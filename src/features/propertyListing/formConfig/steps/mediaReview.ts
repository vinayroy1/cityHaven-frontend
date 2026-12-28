import type { StepConfig } from "../types";
import { titleDescSection } from "./propertyProfile";

export const mediaReviewStep: StepConfig = {
  id: "media",
  label: "Photos & Review",
  title: "Add photos and review your listing",
  caption: "Media & publish",
  kind: "config",
  sections: [
    {
      id: "media",
      title: "Photos",
      fields: [
        {
          id: "media.mediaIds",
          label: "Photos",
          type: "media",
        },
      ],
    },
    titleDescSection,
  ],
};
