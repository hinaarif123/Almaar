export function Frame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`glass relative rounded-[1.75rem] p-6 sm:p-8 ${className}`}>
      <span className="absolute top-2 left-2 h-3 w-3 border-t border-l border-gold" />
      <span className="absolute top-2 right-2 h-3 w-3 border-t border-r border-gold" />
      <span className="absolute bottom-2 left-2 h-3 w-3 border-b border-l border-gold" />
      <span className="absolute right-2 bottom-2 h-3 w-3 border-r border-b border-gold" />
      {children}
    </div>
  );
}
