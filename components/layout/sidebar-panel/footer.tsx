export function Footer() {
  return (
    <div className="z-20 w-full bg-background/95 shadow backdrop-blur supports-backdrop-filter:bg-background/60 border-t">
      <div className="mx-4 md:mx-8 flex h-12 items-center justify-between">
        <p className="text-xs text-muted-foreground">HRIS v1.0</p>
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()}{' '}
          <span className="font-semibold text-foreground">Sound Mind Digital</span>
        </p>
      </div>
    </div>
  );
}
