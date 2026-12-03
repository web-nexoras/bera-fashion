import { Compass, HeartHandshake, Leaf, Sparkles } from "lucide-react";
import { unsplashPhoto } from "@/lib/images";

export const ABOUT_MEDIA = {
  story: unsplashPhoto("photo-1490481651871-ab68de25d43d", 1200),
  craft: unsplashPhoto("photo-1556905055-8f358a7a47b2", 1200),
  team: unsplashPhoto("photo-1445205170230-053b83016050", 1400),
};

export const ABOUT_STATS = [
  ["2021", "Year founded"],
  ["12k+", "Happy customers"],
  ["48+", "Styles in the edit"],
  ["8", "Retail partners"],
];

export const ABOUT_VALUES = [
  {
    icon: Sparkles,
    title: "Considered design",
    text: "Every silhouette begins with a sketch, a fabric swatch and a question: will this feel as good as it looks?",
  },
  {
    icon: Leaf,
    title: "Responsible materials",
    text: "We favour natural fibres, lower-impact dyes and small-batch production over disposable trends.",
  },
  {
    icon: HeartHandshake,
    title: "Made for real life",
    text: "Comfort, fit and versatility guide every decision. Clothes should work around you, not the other way round.",
  },
  {
    icon: Compass,
    title: "Quiet confidence",
    text: "We believe style is personal. Our pieces are designed to whisper, never shout.",
  },
];
