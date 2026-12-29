import { HeaderNav } from "@/app/homePage/components/HeaderNav";
import { FooterLinks } from "@/app/homePage/components/FooterLinks";
import { FavoritesContent } from "./FavoritesContent";

export default function FavoritesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav />
      <div className="flex-1">
        <FavoritesContent />
      </div>
      <FooterLinks />
    </div>
  );
}
