import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.png";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, Siren } from "lucide-react";
import { useState } from "react";

const Navigation = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = () => setIsOpen(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-morphism border-b border-ocean-border">
      <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 sm:space-x-3">
            <img src={logo} alt="Startup Factory Hub" className="w-8 h-8 sm:w-10 sm:h-10 glow-effect" />
          </div>
          
          {/* Desktop Right Side */}
          <div className="hidden md:flex items-center space-x-4">
            <Button variant="ghost" asChild className="min-h-[44px] text-red-500 hover:text-red-400 hover:bg-red-500/10">
              <a href="https://terremotovenezuela.app" target="_blank" rel="noopener noreferrer">
                Emergency Response
              </a>
            </Button>
            <Button variant="ghost" onClick={() => navigate("/about")} className="min-h-[44px]">{t('nav.about')}</Button>
            <Button variant="ghost" onClick={() => navigate("/investor-plan")} className="min-h-[44px]">Investor Plan</Button>
            <Button variant="ghost" onClick={() => navigate("/blog")} className="min-h-[44px]">Blog</Button>
            <Button variant="ghost" onClick={() => navigate("/news")} className="min-h-[44px]">News</Button>
            <Button variant="ghost" onClick={() => navigate("/merch")} className="min-h-[44px]">Merch</Button>
            {user ? (
              <>
                <Button variant="ghost" onClick={() => navigate("/dashboard")} className="min-h-[44px]">{t('nav.dashboard')}</Button>
                <Button variant="hero" size="lg" onClick={async () => { await signOut(); navigate("/"); }} className="min-h-[44px]">{t('auth.signOut')}</Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate("/auth")} className="min-h-[44px]">{t('auth.signIn')}</Button>
                <Button variant="hero" size="lg" onClick={() => navigate("/auth")} className="min-h-[44px]">{t('nav.getStarted')}</Button>
              </>
            )}
          </div>

          {/* Mobile Right Side */}
          <div className="flex md:hidden items-center space-x-2">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden min-h-[44px] min-w-[44px]">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] sm:w-[350px]">
                <div className="flex flex-col space-y-4 mt-8 px-2">
                  <Button variant="outline" asChild className="w-full min-h-[48px] text-base text-red-500 border-red-500/30 hover:bg-red-500/10 hover:text-red-400">
                    <a href="https://terremotovenezuela.app" target="_blank" rel="noopener noreferrer" onClick={closeMenu}>
                      Emergency Response
                    </a>
                  </Button>
                  <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/about"); closeMenu(); }}>
                    {t('nav.about')}
                  </Button>
                  <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/investor-plan"); closeMenu(); }}>
                    Investor Plan
                  </Button>
                  <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/blog"); closeMenu(); }}>
                    Blog
                  </Button>
                  <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/news"); closeMenu(); }}>
                    News
                  </Button>
                  <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/merch"); closeMenu(); }}>
                    Merch
                  </Button>
                  {user ? (
                    <>
                      <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/dashboard"); closeMenu(); }}>
                        {t('nav.dashboard')}
                      </Button>
                      <Button variant="hero" className="w-full min-h-[48px] text-base" onClick={async () => { await signOut(); navigate("/"); closeMenu(); }}>
                        {t('auth.signOut')}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/auth"); closeMenu(); }}>
                        {t('auth.signIn')}
                      </Button>
                      <Button variant="hero" className="w-full min-h-[48px] text-base" onClick={() => { navigate("/auth"); closeMenu(); }}>
                        {t('nav.getStarted')}
                      </Button>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
