export function AppFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          FILI — Module 1 Foundation Setup
        </p>
        <nav
          aria-label="Footer navigation"
          className="flex items-center gap-6 text-sm text-muted-foreground"
        >
          <a
            href="#architecture"
            className="transition-colors hover:text-foreground whitespace-nowrap shrink-0"
          >
            Architecture
          </a>
          <a
            href="#database"
            className="transition-colors hover:text-foreground whitespace-nowrap shrink-0"
          >
            Database Setup
          </a>
          <a
            href="#roadmap"
            className="transition-colors hover:text-foreground whitespace-nowrap shrink-0"
          >
            Roadmap
          </a>
        </nav>
      </div>
    </footer>
  );
}
