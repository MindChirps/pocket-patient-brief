import { describe, expect, it } from "vitest";
import { sentenceCase } from "./brief";

describe("sentenceCase", () => {
  it("standardises medicine names", () => {
    expect(sentenceCase("HOmisure D3")).toBe("Homisure D3");
    expect(sentenceCase("SILODAL d 8")).toBe("Silodal d 8");
    expect(sentenceCase("istamet 50/500")).toBe("Istamet 50/500");
    expect(sentenceCase("telmisartan 40mg")).toBe("Telmisartan 40mg");
  });
});

import { titleCase } from "./brief";
describe("titleCase", () => {
  it("capitalises every word of surgery names", () => {
    expect(titleCase("cATARACT LEFT EYE")).toBe("Cataract Left Eye");
    expect(titleCase("Cataract Rigjht eyE")).toBe("Cataract Rigjht Eye");
    expect(titleCase("CABG")).toBe("CABG");
  });
});
