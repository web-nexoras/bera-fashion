import { Clock3, Mail, MapPin, Phone } from "lucide-react";
import { SITE } from "@/lib/constants";
import { unsplashPhoto } from "@/lib/images";

export const CONTACT_MEDIA = {
  hero: unsplashPhoto("photo-1441984904996-e0b6ba687e04", 1600),
  studio: unsplashPhoto("photo-1441986300917-64674bd600d8", 900),
};

export const CONTACT_INFO_CARDS = [
  { icon: MapPin, label: "Visit us", lines: [SITE.address] },
  { icon: Mail, label: "Email us", lines: [SITE.email, "We reply within 24 hours"] },
  { icon: Phone, label: "Call us", lines: [SITE.phone, "Sat–Thu, 10am – 7pm"] },
  { icon: Clock3, label: "Support hours", lines: ["Saturday – Thursday", "10:00am – 7:00pm (BST)"] },
];

export const CONTACT_TOPICS = [
  "General enquiry",
  "Order support",
  "Returns & exchanges",
  "Wholesale",
  "Feedback",
];
