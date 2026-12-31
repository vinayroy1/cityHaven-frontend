import { toast } from "sonner";
import { stageUpload, uploadStagedInBody } from "@/lib/deferredUpload";
import * as funnel from "@/lib/listingFunnel";

jest.mock("sonner", () => ({ toast: { loading: jest.fn(), dismiss: jest.fn(), error: jest.fn() } }));

jest.mock("@/lib/listingFunnel", () => ({ openListingForm: jest.fn(), reportPhotoError: jest.fn(), reportPhotoAdded: jest.fn() }));

type Ask = { action?: { onClick: () => void }; cancel?: { onClick: () => void }; onDismiss?: () => void };
const asked = () => (toast.error as unknown as jest.Mock).mock.calls.at(-1)![1] as Ask;
const wait = (ms = 5000) => jest.advanceTimersByTimeAsync(ms);
let n = 0;
const photo = (upload: () => Promise<string>) => stageUpload(new Blob(["x"], { type: "image/webp" }), upload);
const broken = () => jest.fn(async (): Promise<string> => Promise.reject(new TypeError("Failed to fetch")));
const report = funnel.reportPhotoError as jest.Mock;
const onForm = (form: string) => (funnel.openListingForm as jest.Mock).mockReturnValue(form);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  URL.createObjectURL = () => `blob:test/${++n}`;
  onForm("property");
});
afterEach(() => {
  jest.useRealTimers();
});

test("a connection that drops for a moment is not noticed", async () => {
  const up = broken().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce("https://r2/a.webp");
  const sent = uploadStagedInBody({ media: [{ url: photo(up) }] });
  await wait();
  expect(await sent).toEqual({ media: [{ url: "https://r2/a.webp" }] });
  expect(up).toHaveBeenCalledTimes(2);
  expect(report).not.toHaveBeenCalled();
});

test("post without the photos that failed; the good one is kept", async () => {
  const good = jest.fn(async () => "https://r2/good.webp");
  const bad = broken();
  const sent = uploadStagedInBody({ title: "Godown", media: [{ url: photo(good) }, { url: photo(bad) }] });
  await wait();
  expect(bad).toHaveBeenCalledTimes(3);
  expect(report.mock.calls[0][1]).toMatchObject({ reason: "TypeError: Failed to fetch", failed: 1, total: 2 });
  asked().cancel!.onClick();
  expect(await sent).toEqual({ title: "Godown", media: [{ url: "https://r2/good.webp" }] });
});

test("try again uploads only what is missing", async () => {
  const good = jest.fn(async () => "https://r2/good2.webp");
  const bad = broken();
  const sent = uploadStagedInBody([photo(good), photo(bad)]);
  await wait();
  bad.mockResolvedValue("https://r2/late.webp");
  asked().action!.onClick();
  await wait();
  expect(await sent).toEqual(["https://r2/good2.webp", "https://r2/late.webp"]);
  expect(good).toHaveBeenCalledTimes(1);
});

test("closing the message, or a form that needs photos: the save fails", async () => {
  const closed = uploadStagedInBody([photo(broken())]).catch((e: Error) => e.message);
  await wait();
  asked().onDismiss!();
  expect(await closed).toBe("Failed to fetch");
  onForm("project");
  const needed = uploadStagedInBody([photo(broken())]).catch((e: Error) => e.message);
  await wait();
  expect(await needed).toBe("Failed to fetch");
  expect(asked().cancel).toBeUndefined();
});
