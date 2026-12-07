export default function WorkspacePanelHeading({ title, description, children }) {
    return <header className="workspace-panel-heading">
        <div><h2>{title}</h2><p>{description}</p></div>
        {children}
    </header>;
}
