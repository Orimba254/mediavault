// Product configuration and navigation. Edit here to extend product configuration and navigation.
export const config = Object.freeze({
  productName: "MediaVault", wordmark: "mediaVault.", slogan: "Every Asset. Every Story.",
  tagline: "Digital Asset Management for Organizations Making a Difference.",
  organizationId: "org-template", organizationLabel: "Your organization",
  themes: ["light", "dark"], defaultTheme: "light", storageProvider: "hybrid", activeStorageAdapter: "local-private",
  defaultRole: "admin", fieldMaxMiB: 20, fileSizeLimits: { photoMB: 40, videoMB: 40, documentMB: 100, brandAssetMB: 100 },
  features: { demoRoleSwitch: false, themeSwitch: true, previewSearch: true, libraryUploads: true },
  primaryNav: [
    { id: "discover", label: "Discover", icon: "compass", href: "index.html" },
    { id: "library", label: "Library", icon: "images", href: "library.html" },
    { id: "collections", label: "Collections", icon: "folder", href: "collections.html" },
    { id: "workspaces", label: "Workspaces", icon: "workspaces", href: "workspaces.html" }
  ],
  secondaryNav: [
    { id: "portal", label: "Portal", icon: "globe", href: "portal.html" },
    { id: "intelligence", label: "Intelligence", icon: "sparkles", href: "intelligence.html" },
    { id: "archive-integrity", label: "Archive integrity", icon: "shield", href: "archive-integrity.html" },
    { id: "rights", label: "Rights & consent", icon: "shield", href: "rights.html" },
    { id: "field", label: "Field", icon: "phone", href: "field.html" },
    { id: "editorial", label: "Content requests", icon: "workspaces", href: "editorial.html" },
    { id: "workflows", label: "Media workflows", icon: "studio", href: "workflows.html" },
    { id: "studio", label: "Studio", icon: "studio", href: "studio.html" },
    { id: "analytics", label: "Analytics", icon: "chart", href: "analytics.html" },
    { id: "storage", label: "Storage", icon: "folder", href: "storage.html" },
    { id: "users", label: "Users", icon: "workspaces", href: "users.html" },
    { id: "collaboration", label: "Collaboration", icon: "workspaces", href: "collaboration.html" },
    { id: "organization", label: "Organization", icon: "workspaces", href: "organization.html" },
    { id: "account", label: "My account", icon: "shield", href: "account.html" },
    { id: "help", label: "Help & training", icon: "info", href: "help.html" }
  ],
  brand: { light: "assets/brand/mediavault-horizontal.png", dark: "assets/brand/mediavault-horizontal-dark.png", original: "assets/brand/mediavault-original.webp", symbol: "assets/brand/mediavault-symbol.png" },
  batchLabel: "Connected edition · 1.0.0-rc.1", notices: { demo: "Private media archive", role: "Private archive" }
});
