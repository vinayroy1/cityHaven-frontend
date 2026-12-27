/**
 * Keeps React working when the browser translates the page (Chrome "Translate to Hindi / Marathi…").
 *
 * The translator swaps text nodes for <font> elements. React still holds the original text nodes, so the
 * next time it removes one, or inserts something before one, the browser throws NotFoundError and the whole
 * page falls back to "Something went wrong" (https://github.com/facebook/react/issues/11538). Here those two
 * calls act on the <font> that took the text's place instead. Untranslated pages behave exactly as before.
 */
let installed = false;

export function installTranslateSafeDom() {
  if (installed || typeof window === "undefined" || typeof MutationObserver === "undefined") return;
  installed = true;

  /** Original text node -> the translator's element now shown in its place. */
  const replacedBy = new WeakMap<Node, Node>();
  const claimed = new WeakSet<Node>();
  const isFont = (n: Node | null | undefined): n is Node => n?.nodeName === "FONT";

  const learn = (records: MutationRecord[]) => {
    for (const r of records) {
      for (const gone of Array.from(r.removedNodes)) {
        if (gone.nodeType !== Node.TEXT_NODE || replacedBy.has(gone)) continue;
        const font = [...Array.from(r.addedNodes), r.previousSibling, r.nextSibling].find((n) => isFont(n) && !claimed.has(n));
        if (!font) continue;
        replacedBy.set(gone, font);
        claimed.add(font);
      }
    }
  };
  const observer = new MutationObserver(learn);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  const nativeRemove = Node.prototype.removeChild;
  const nativeInsert = Node.prototype.insertBefore;

  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (!(child instanceof Node) || child.parentNode === this) return nativeRemove.call(this, child) as T;
    learn(observer.takeRecords());
    const font = replacedBy.get(child);
    if (font?.parentNode) {
      nativeRemove.call(font.parentNode, font);
      return child;
    }
    // The translator moved it inside one of its own elements, or it is already gone.
    if (child.parentNode && this.contains(child)) nativeRemove.call(child.parentNode, child);
    return child;
  };

  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (!ref || !(ref instanceof Node) || ref.parentNode === this) return nativeInsert.call(this, node, ref) as T;
    learn(observer.takeRecords());
    let at: Node | null = replacedBy.get(ref) ?? ref;
    while (at && at.parentNode !== this) at = at.parentNode;
    return nativeInsert.call(this, node, at) as T;
  };
}
