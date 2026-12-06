import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { useAutosave } from "../useAutosave";
import { stepReadinessStatus } from "../readiness";

describe("merged steps", () => {
  test("an edit saves to the section its field belongs to, not the step's first section", async () => {
    jest.useFakeTimers();
    const save = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => {
      const form = useForm({ defaultValues: { identity: { name: "" }, location: { city: "" } } });
      const autosave = useAutosave({
        form,
        sectionKey: "identity",
        save,
        debounceMs: 10,
        sectionOf: (n) => (["identity", "location"].includes(n.split(".")[0]) ? n.split(".")[0] : undefined),
      });
      return { form, autosave };
    });
    await act(async () => {
      result.current.form.setValue("location.city", "Noida", { shouldDirty: true });
      jest.advanceTimersByTime(20);
    });
    await act(async () => {
      await result.current.autosave.flush();
    });
    expect(save.mock.calls.map((c) => c[0])).toContain("location");
    expect(save.mock.calls.map((c) => c[0])).not.toContain("identity");
    jest.useRealTimers();
  });

  test("readiness status covers every merged section id", () => {
    const report = { items: [{ id: "a", stepId: "location", label: "City", level: "SUBMIT" as const, done: false }] } as Parameters<typeof stepReadinessStatus>[0];
    expect(stepReadinessStatus(report, ["identity", "location"], "SUBMIT")).toBe("todo");
    expect(stepReadinessStatus(report, "identity", "SUBMIT")).toBe("none");
  });
});
