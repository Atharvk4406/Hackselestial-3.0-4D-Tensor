// The list of pages shown in the sidebar and the mobile bottom bar.
// Add a new page here and it appears in the navigation automatically.
import { Layers, LineChart, ScanFace, ShieldCheck } from "lucide-react";

// Sidebar headings, in the order they are shown.
export const navGroups = ["Classroom", "Review"] as const;

// `shortTitle` is the label used in the narrow bottom bar on phones.
export const navItems = [
  {
    title: "Live Monitor",
    shortTitle: "Monitor",
    to: "/live-monitor",
    icon: ScanFace,
    group: "Classroom",
  },
  {
    title: "Active Classes",
    shortTitle: "Classes",
    to: "/active-classes",
    icon: Layers,
    group: "Classroom",
  },
  {
    title: "Session Reports",
    shortTitle: "Reports",
    to: "/session-reports",
    icon: LineChart,
    group: "Review",
  },
  {
    title: "Privacy & Consent",
    shortTitle: "Privacy",
    to: "/privacy-consent",
    icon: ShieldCheck,
    group: "Review",
  },
] as const;
