import { describe, expect, it } from "vitest";
import {
  assertReason,
  mergeCandidateData,
  validateCandidateDataComplete,
} from "./candidate-data.js";

const complete = {
  fullName: "Иван Иванов",
  professionalCategory: "адвокат",
  organization: "Bureau",
  about: "Играю в шахматы",
  contact: "@ivan",
};

describe("candidateData", () => {
  it("accepts complete payload on submit", () => {
    const r = validateCandidateDataComplete(complete);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.fullName).toBe("Иван Иванов");
      expect(r.value.organization).toBe("Bureau");
    }
  });

  it("rejects incomplete payload", () => {
    const r = validateCandidateDataComplete({ fullName: "A" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("application_incomplete");
      expect(r.errors.some((e) => e.field === "about")).toBe(true);
    }
  });

  it("merges partial patch and clears organization", () => {
    const merged = mergeCandidateData(
      { ...complete },
      { about: "  updated  ", organization: "" },
    );
    expect(merged.about).toBe("updated");
    expect(merged.organization).toBeUndefined();
  });

  it("rejects empty reason", () => {
    expect(assertReason("  ")).toBeNull();
    expect(assertReason("нет кворума")).toBe("нет кворума");
  });
});
