import { useTheme } from "@/contexts/ThemeContext";
import { THEME_NAMES, getTheme } from "@/lib/themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Moon, Sun, Palette } from "lucide-react";

/**
 * Theme Switcher Component
 * Allows users to switch between themes and light/dark modes
 * Design: Cyberpunk neon with dropdown menu
 */
export function ThemeSwitcher() {
  const { theme, mode, setTheme, setMode, switchable } = useTheme();

  if (!switchable) {
    return null;
  }

  const currentTheme = getTheme(theme);
  const canToggleMode = currentTheme.modes.length > 1;

  return (
    <div className="flex items-center gap-2">
      {/* Mode Toggle - locked (disabled) when the theme supports only one mode */}
      <Button
        variant="ghost"
        size="icon"
        disabled={!canToggleMode}
        onClick={() => setMode(mode === "light" ? "dark" : "light")}
        className="neon-glow"
        title={
          canToggleMode
            ? `Switch to ${mode === "light" ? "dark" : "light"} mode`
            : `${currentTheme.label} only supports ${mode} mode`
        }
      >
        {mode === "light" ? (
          <Moon className="h-4 w-4" />
        ) : (
          <Sun className="h-4 w-4" />
        )}
      </Button>

      {/* Theme Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="neon-glow"
            title="Switch theme"
          >
            <Palette className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>Themes</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {THEME_NAMES.map((themeName) => {
            const themeObj = getTheme(themeName);
            return (
              <DropdownMenuItem
                key={themeName}
                onClick={() => setTheme(themeName)}
                className={theme === themeName ? "bg-primary/20" : ""}
              >
                <span className="flex items-center gap-2 w-full">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: themeObj.colors.dark["--primary"],
                    }}
                  />
                  {themeObj.label}
                  {theme === themeName && (
                    <span className="ml-auto text-xs text-primary">✓</span>
                  )}
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
