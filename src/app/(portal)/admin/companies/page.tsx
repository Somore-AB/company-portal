import { redirect } from "next/navigation";

// Företag och moduler was folded into Ansvariga (the "Visa" boxes are the modules).
// Old links and bookmarks land there.
export default function CompaniesAdminPage() {
  redirect("/admin/responsibilities");
}
