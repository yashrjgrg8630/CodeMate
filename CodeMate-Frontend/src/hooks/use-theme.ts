import { useEffect } from "react";

export function useTheme() {
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    window.localStorage.setItem("codemate-theme", "light");
  }, []);
}
