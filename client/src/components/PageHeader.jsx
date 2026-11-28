const PageHeader = ({ title, intro, children }) => (
  <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">
      <p className="eyebrow">
        {new Date().toLocaleDateString("en-IN", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>
      <h1 className="page-title">{title}</h1>
      {intro && <p className="page-intro">{intro}</p>}
    </div>
    {children && <div className="flex items-center gap-3">{children}</div>}
  </header>
);

export default PageHeader;