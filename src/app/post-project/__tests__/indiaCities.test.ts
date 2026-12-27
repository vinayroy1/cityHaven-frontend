import { INDIA_STATES, stateForCity, statesOfCity } from "../indiaCities";

describe("project form: state of a city", () => {
  it.each([["Noida", "Uttar Pradesh"], ["Mumbai", "Maharashtra"], ["Pune", "Maharashtra"], ["Jaipur", "Rajasthan"], ["Faridabad", "Haryana"], ["Chandigarh", "Chandigarh"]])("%s is in %s", (city, state) => {
    expect(statesOfCity(city)).toContain(state);
  });
  it("never puts another state's city under Chandigarh", () => {
    expect(statesOfCity("Noida")).toEqual(["Uttar Pradesh"]);
    expect(INDIA_STATES.find((s) => s.state === "Chandigarh")?.cities).not.toContain("Mumbai");
  });
  it("corrects a wrong state, keeps a fitting one, and asks when unsure", () => {
    expect(stateForCity("Noida", "Chandigarh")).toBe("Uttar Pradesh");
    expect(stateForCity("Aurangabad", "Bihar")).toBe("Bihar");
    expect(stateForCity("Aurangabad", "")).toBe("");
    expect(stateForCity("My Village", "Goa")).toBe("Goa");
  });
  it("reports every state for a shared name, so the form asks", () => {
    expect(statesOfCity("Aurangabad").length).toBeGreaterThan(1);
  });
});
