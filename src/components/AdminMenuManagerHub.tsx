import React, { useState, useEffect } from 'react';
import { 
  Menu as MenuIcon, 
  Plus, 
  Trash2, 
  Save, 
  RotateCcw, 
  ChevronDown, 
  ChevronUp, 
  MoveUp, 
  MoveDown, 
  ExternalLink, 
  Globe, 
  Search, 
  Server, 
  Sparkles, 
  Layers, 
  ShieldCheck, 
  BookOpen, 
  Building2, 
  Headphones, 
  Settings, 
  CreditCard, 
  Mail, 
  Database, 
  Terminal, 
  FolderArchive, 
  LayoutGrid, 
  Check, 
  HelpCircle,
  Link as LinkIcon,
  Tag,
  Eye,
  Sliders,
  FolderGit2
} from 'lucide-react';
import { 
  menuManagerService, 
  MenuStructure, 
  MenuItem, 
  MenuLocationConfig, 
  AVAILABLE_PAGE_PRESETS 
} from '../services/menuManagerService';

const ICON_OPTIONS: { [key: string]: React.ElementType } = {
  Globe,
  Search,
  Server,
  Sparkles,
  Layers,
  ShieldCheck,
  BookOpen,
  Building2,
  Headphones,
  Settings,
  CreditCard,
  Mail,
  Database,
  Terminal,
  FolderArchive,
  LayoutGrid,
  FolderGit2,
  LinkIcon,
};

export const AdminMenuManagerHub: React.FC = () => {
  const [menus, setMenus] = useState<MenuStructure[]>([]);
  const [locations, setLocations] = useState<MenuLocationConfig[]>([]);
  const [selectedMenuId, setSelectedMenuId] = useState<string>('primary-menu');
  const [activeMenu, setActiveMenu] = useState<MenuStructure | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // New Menu Creation Modal State
  const [isCreatingMenu, setIsCreatingMenu] = useState(false);
  const [newMenuName, setNewMenuName] = useState('');

  // Accordion Section States for Left Column (Add Menu Items)
  const [pagesAccordionOpen, setPagesAccordionOpen] = useState(true);
  const [customLinksAccordionOpen, setCustomLinksAccordionOpen] = useState(false);
  const [cpanelToolsAccordionOpen, setCpanelToolsAccordionOpen] = useState(false);

  // Form states for adding items
  const [selectedPageUrls, setSelectedPageUrls] = useState<{ [key: string]: boolean }>({});
  
  // Custom Link Form State
  const [customLinkUrl, setCustomLinkUrl] = useState('');
  const [customLinkLabel, setCustomLinkLabel] = useState('');
  const [customLinkTargetBlank, setCustomLinkTargetBlank] = useState(false);
  const [customLinkIcon, setCustomLinkIcon] = useState('LinkIcon');
  const [customLinkBadge, setCustomLinkBadge] = useState('');

  // Toast Notification & Two-step confirmation
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<'delete' | 'reset' | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadData = () => {
    const allMenus = menuManagerService.getMenus();
    const allLocs = menuManagerService.getLocations();
    setMenus(allMenus);
    setLocations(allLocs);

    const current = allMenus.find((m) => m.id === selectedMenuId) || allMenus[0] || null;
    if (current) {
      setSelectedMenuId(current.id);
      setActiveMenu(JSON.parse(JSON.stringify(current))); // Deep clone for local editing
    }
  };

  useEffect(() => {
    loadData();
    const unsub = menuManagerService.subscribe(() => {
      loadData();
    });
    return unsub;
  }, []);

  const handleSelectMenu = (id: string) => {
    setSelectedMenuId(id);
    const m = menus.find((item) => item.id === id);
    if (m) {
      setActiveMenu(JSON.parse(JSON.stringify(m)));
      setExpandedItemId(null);
    }
  };

  const handleSaveMenu = () => {
    if (!activeMenu) return;
    menuManagerService.saveMenu(activeMenu);
    showToast(`Menu "${activeMenu.name}" saved successfully!`);
  };

  const handleCreateNewMenuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenuName.trim()) return;
    const created = menuManagerService.createMenu(newMenuName.trim());
    setSelectedMenuId(created.id);
    setActiveMenu(JSON.parse(JSON.stringify(created)));
    setIsCreatingMenu(false);
    setNewMenuName('');
    showToast(`Created new menu "${created.name}"`);
  };

  const handleDeleteCurrentMenu = () => {
    if (!activeMenu) return;
    if (menus.length <= 1) {
      showToast('Cannot delete the last remaining menu in the system.');
      return;
    }
    if (pendingAction !== 'delete') {
      setPendingAction('delete');
      showToast(`Click delete again within 5 seconds to delete menu "${activeMenu.name}".`);
      setTimeout(() => setPendingAction((p) => (p === 'delete' ? null : p)), 5000);
      return;
    }
    setPendingAction(null);
    menuManagerService.deleteMenu(activeMenu.id);
    const remaining = menuManagerService.getMenus();
    setSelectedMenuId(remaining[0].id);
    setActiveMenu(JSON.parse(JSON.stringify(remaining[0])));
    showToast('Menu deleted.');
  };

  const handleResetToDefaults = () => {
    if (pendingAction !== 'reset') {
      setPendingAction('reset');
      showToast('Click Reset again within 5 seconds to restore all menus to default presets.');
      setTimeout(() => setPendingAction((p) => (p === 'reset' ? null : p)), 5000);
      return;
    }
    setPendingAction(null);
    menuManagerService.resetToDefaults();
    loadData();
    showToast('Menus reset to defaults.');
  };

  // Add Selected Pages to Active Menu
  const handleAddPagesToMenu = () => {
    if (!activeMenu) return;
    const pagesToAdd = AVAILABLE_PAGE_PRESETS.filter((p) => selectedPageUrls[p.url]);
    if (pagesToAdd.length === 0) {
      showToast('Please select at least one page to add.');
      return;
    }

    const updatedItems = [...activeMenu.items];
    pagesToAdd.forEach((p) => {
      updatedItems.push({
        id: `item-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        label: p.label,
        url: p.url,
        icon: p.icon,
        badge: p.badge,
        badgeColor: p.badge ? 'bg-indigo-500 text-white' : undefined,
        order: updatedItems.length + 1,
        visibility: 'all',
      });
    });

    const updatedMenu = { ...activeMenu, items: updatedItems };
    setActiveMenu(updatedMenu);
    menuManagerService.saveMenu(updatedMenu);
    setSelectedPageUrls({});
    showToast(`Added ${pagesToAdd.length} item(s) to menu.`);
  };

  // Add Custom Link to Active Menu
  const handleAddCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMenu || !customLinkLabel.trim() || !customLinkUrl.trim()) return;

    const newItem: MenuItem = {
      id: `item-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      label: customLinkLabel.trim(),
      url: customLinkUrl.trim(),
      target: customLinkTargetBlank ? '_blank' : '_self',
      icon: customLinkIcon,
      badge: customLinkBadge.trim() || undefined,
      badgeColor: customLinkBadge.trim() ? 'bg-blue-600 text-white' : undefined,
      order: activeMenu.items.length + 1,
      visibility: 'all',
      isCustom: true,
    };

    const updatedMenu = { ...activeMenu, items: [...activeMenu.items, newItem] };
    setActiveMenu(updatedMenu);
    menuManagerService.saveMenu(updatedMenu);
    setCustomLinkLabel('');
    setCustomLinkUrl('');
    setCustomLinkBadge('');
    setCustomLinkTargetBlank(false);
    showToast(`Custom link "${newItem.label}" added to menu.`);
  };

  // Add cPanel / Hosting Tools Preset
  const handleAddCpanelTool = (tool: { label: string; url: string; icon: string; badge?: string }) => {
    if (!activeMenu) return;
    const newItem: MenuItem = {
      id: `item-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      label: tool.label,
      url: tool.url,
      icon: tool.icon,
      badge: tool.badge,
      badgeColor: 'bg-orange-500 text-white',
      order: activeMenu.items.length + 1,
      visibility: 'all',
    };
    const updatedMenu = { ...activeMenu, items: [...activeMenu.items, newItem] };
    setActiveMenu(updatedMenu);
    menuManagerService.saveMenu(updatedMenu);
    showToast(`Added "${tool.label}" to menu.`);
  };

  // Move Menu Item Up/Down
  const handleMoveItem = (index: number, direction: 'up' | 'down') => {
    if (!activeMenu) return;
    const items = [...activeMenu.items];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const temp = items[index];
    items[index] = items[targetIndex];
    items[targetIndex] = temp;

    // Reassign order
    items.forEach((it, idx) => {
      it.order = idx + 1;
    });

    const updatedMenu = { ...activeMenu, items };
    setActiveMenu(updatedMenu);
    menuManagerService.saveMenu(updatedMenu);
  };

  // Delete an Item from the Menu
  const handleDeleteItem = (itemId: string) => {
    if (!activeMenu) return;
    const items = activeMenu.items.filter((i) => i.id !== itemId);
    items.forEach((it, idx) => {
      it.order = idx + 1;
    });
    const updatedMenu = { ...activeMenu, items };
    setActiveMenu(updatedMenu);
    menuManagerService.saveMenu(updatedMenu);
    showToast('Menu item removed.');
  };

  // Update specific item properties (Label, URL, Target, Visibility, etc.)
  const handleUpdateItemProperty = (itemId: string, updates: Partial<MenuItem>) => {
    if (!activeMenu) return;
    const items = activeMenu.items.map((i) => (i.id === itemId ? { ...i, ...updates } : i));
    setActiveMenu({ ...activeMenu, items });
  };

  // Toggle Location Assignment for current menu
  const handleToggleLocation = (locationId: string, assigned: boolean) => {
    if (!activeMenu) return;
    if (assigned) {
      menuManagerService.setLocationAssignment(locationId, activeMenu.id);
    } else {
      // Find fallback or keep unchanged
      const fallback = menus.find((m) => m.id !== activeMenu.id) || activeMenu;
      menuManagerService.setLocationAssignment(locationId, fallback.id);
    }
    setLocations(menuManagerService.getLocations());
    showToast('Menu location settings updated.');
  };

  return (
    <div className="space-y-6">
      {/* Toast alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-4">
          <Check className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-blue-950 text-white rounded-3xl p-6 sm:p-8 border border-indigo-500/20 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-bold text-xs uppercase tracking-wider mb-2">
              <MenuIcon className="w-4 h-4" />
              <span>WordPress-Style Menu & Navigation Manager</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Menus & Navigation Control
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl">
              Create, rename, reorder, and configure custom navigation menus with custom links, badges, role visibility, and multiple display locations across your platform.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleResetToDefaults}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-all border border-white/10"
              title="Restore standard WordPress menu structure"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              onClick={handleSaveMenu}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-blue-600/30 transition-all hover:scale-105"
            >
              <Save className="w-4 h-4" />
              <span>Save Menu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Menu Selector Top Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Select a menu to edit:
          </span>
          <select
            value={selectedMenuId}
            onChange={(e) => handleSelectMenu(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
          >
            {menus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.items.length} items)
              </option>
            ))}
          </select>

          <button
            onClick={() => setIsCreatingMenu(!isCreatingMenu)}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 font-bold text-xs flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>create a new menu</span>
          </button>
        </div>

        {activeMenu && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Menu Name:</span>
            <input
              type="text"
              value={activeMenu.name}
              onChange={(e) => setActiveMenu({ ...activeMenu, name: e.target.value })}
              className="px-3 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none w-48 sm:w-64"
            />
          </div>
        )}
      </div>

      {/* New Menu Creation Inline Panel */}
      {isCreatingMenu && (
        <form
          onSubmit={handleCreateNewMenuSubmit}
          className="bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3 animate-in fade-in"
        >
          <div className="flex items-center gap-2 flex-1 w-full">
            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300 shrink-0">
              New Menu Name:
            </span>
            <input
              type="text"
              value={newMenuName}
              onChange={(e) => setNewMenuName(e.target.value)}
              placeholder="e.g. Header Top Links, Sidebar Menu, Reseller Nav"
              className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
              required
            />
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-sm"
            >
              Create Menu
            </button>
            <button
              type="button"
              onClick={() => setIsCreatingMenu(false)}
              className="px-3 py-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white font-bold text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Main 2-Column Workspace: Left (Add items) | Right (Menu structure) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Add Menu Items (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="font-extrabold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
            Add menu items
          </div>

          {/* ACCORDION 1: PAGES */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              onClick={() => setPagesAccordionOpen(!pagesAccordionOpen)}
              className="w-full px-4 py-3.5 flex items-center justify-between font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-50/75 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-500" />
                <span>Pages & Views</span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${pagesAccordionOpen ? 'rotate-180' : ''}`} />
            </button>

            {pagesAccordionOpen && (
              <div className="p-4 space-y-3">
                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 text-xs">
                  {AVAILABLE_PAGE_PRESETS.map((page) => (
                    <label
                      key={page.url}
                      className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={!!selectedPageUrls[page.url]}
                        onChange={(e) =>
                          setSelectedPageUrls({
                            ...selectedPageUrls,
                            [page.url]: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {page.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          View: {page.url}
                        </span>
                      </div>
                      {page.badge && (
                        <span className="text-[9px] font-black px-1.5 py-0.2 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 rounded">
                          {page.badge}
                        </span>
                      )}
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      const all: { [key: string]: boolean } = {};
                      AVAILABLE_PAGE_PRESETS.forEach((p) => (all[p.url] = true));
                      setSelectedPageUrls(all);
                    }}
                    className="text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    onClick={handleAddPagesToMenu}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-sm transition-all"
                  >
                    Add to Menu
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 2: CUSTOM LINKS */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              onClick={() => setCustomLinksAccordionOpen(!customLinksAccordionOpen)}
              className="w-full px-4 py-3.5 flex items-center justify-between font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-50/75 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-emerald-500" />
                <span>Custom Links</span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${customLinksAccordionOpen ? 'rotate-180' : ''}`} />
            </button>

            {customLinksAccordionOpen && (
              <form onSubmit={handleAddCustomLink} className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    URL or View Key:
                  </label>
                  <input
                    type="text"
                    value={customLinkUrl}
                    onChange={(e) => setCustomLinkUrl(e.target.value)}
                    placeholder="https://example.com or 'hosting_packages'"
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Link Text / Name:
                  </label>
                  <input
                    type="text"
                    value={customLinkLabel}
                    onChange={(e) => setCustomLinkLabel(e.target.value)}
                    placeholder="e.g. VIP Dedicated Servers"
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Icon:
                    </label>
                    <select
                      value={customLinkIcon}
                      onChange={(e) => setCustomLinkIcon(e.target.value)}
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none font-medium"
                    >
                      {Object.keys(ICON_OPTIONS).map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Badge (optional):
                    </label>
                    <input
                      type="text"
                      value={customLinkBadge}
                      onChange={(e) => setCustomLinkBadge(e.target.value)}
                      placeholder="e.g. NEW, 50% OFF"
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customLinkTargetBlank}
                    onChange={(e) => setCustomLinkTargetBlank(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Open link in a new tab (_blank)
                  </span>
                </label>

                <div className="pt-2 text-right">
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all"
                  >
                    Add to Menu
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* ACCORDION 3: CPANEL & HOSTING PRESET SHORTCUTS */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <button
              onClick={() => setCpanelToolsAccordionOpen(!cpanelToolsAccordionOpen)}
              className="w-full px-4 py-3.5 flex items-center justify-between font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-50/75 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-orange-500" />
                <span>cPanel Shortcuts & Tools</span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${cpanelToolsAccordionOpen ? 'rotate-180' : ''}`} />
            </button>

            {cpanelToolsAccordionOpen && (
              <div className="p-4 space-y-2 text-xs">
                {[
                  { label: 'cPanel File Manager', url: 'client_portal', icon: 'FolderArchive', badge: 'Files' },
                  { label: 'phpMyAdmin Database Hub', url: 'client_portal', icon: 'Database', badge: 'MySQL' },
                  { label: 'Roundcube Webmail', url: 'client_portal', icon: 'Mail', badge: 'Webmail' },
                  { label: 'DNS Zone Editor', url: 'client_portal', icon: 'Globe', badge: 'DNS' },
                  { label: 'AutoSSL Security Status', url: 'client_portal', icon: 'ShieldCheck', badge: 'SSL' },
                  { label: 'SSH Terminal Shell', url: 'client_portal', icon: 'Terminal', badge: 'CLI' },
                ].map((tool) => (
                  <div
                    key={tool.label}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 hover:border-orange-400/40 transition-colors"
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {tool.label}
                    </div>
                    <button
                      onClick={() => handleAddCpanelTool(tool)}
                      className="px-2 py-1 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-bold text-[10px] rounded-lg transition-colors"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Menu Structure & Settings (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-2">
              <div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  Menu Structure
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Change menu item names, reorder hierarchy, and configure custom link targets.
                </p>
              </div>
              <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl">
                {activeMenu ? `${activeMenu.items.length} Menu Items` : 'No Menu Selected'}
              </span>
            </div>

            {/* Menu Items List */}
            {activeMenu && activeMenu.items.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400 text-xs">
                No items in this menu yet. Use the panels on the left to add pages or custom links.
              </div>
            ) : (
              <div className="space-y-3">
                {activeMenu?.items.map((item, index) => {
                  const isExpanded = expandedItemId === item.id;
                  const IconComp = ICON_OPTIONS[item.icon || 'Globe'] || Globe;

                  return (
                    <div
                      key={item.id}
                      className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs overflow-hidden transition-all"
                    >
                      {/* Top Bar of Item */}
                      <div className="p-3.5 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 font-mono text-[10px] font-bold shrink-0">
                            {index + 1}
                          </span>
                          <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 shrink-0">
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-extrabold text-xs text-slate-900 dark:text-white truncate block">
                              {item.label}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono truncate block">
                              {item.url} {item.target === '_blank' && '(_blank)'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${item.badgeColor || 'bg-blue-600 text-white'}`}>
                              {item.badge}
                            </span>
                          )}

                          {/* Reorder Buttons */}
                          <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-0.5">
                            <button
                              disabled={index === 0}
                              onClick={() => handleMoveItem(index, 'up')}
                              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              title="Move Up"
                            >
                              <MoveUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={index === activeMenu.items.length - 1}
                              onClick={() => handleMoveItem(index, 'down')}
                              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              title="Move Down"
                            >
                              <MoveDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                            title="Expand Item Settings"
                          >
                            <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Item Form */}
                      {isExpanded && (
                        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/60 space-y-3 text-xs animate-in fade-in">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Navigation Label (Menu Name):
                              </label>
                              <input
                                type="text"
                                value={item.label}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, { label: e.target.value })
                                }
                                className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                URL or View Target:
                              </label>
                              <input
                                type="text"
                                value={item.url}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, { url: e.target.value })
                                }
                                className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Icon:
                              </label>
                              <select
                                value={item.icon || 'Globe'}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, { icon: e.target.value })
                                }
                                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium focus:outline-none"
                              >
                                {Object.keys(ICON_OPTIONS).map((ic) => (
                                  <option key={ic} value={ic}>
                                    {ic}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Badge Text (optional):
                              </label>
                              <input
                                type="text"
                                value={item.badge || ''}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, { badge: e.target.value || undefined })
                                }
                                placeholder="e.g. HOT, NEW, PRO"
                                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Visibility:
                              </label>
                              <select
                                value={item.visibility || 'all'}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, {
                                    visibility: e.target.value as any,
                                  })
                                }
                                className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-medium focus:outline-none"
                              >
                                <option value="all">Everyone (Public)</option>
                                <option value="guest">Guests Only</option>
                                <option value="authenticated">Logged In Users</option>
                                <option value="admin">Admin & Staff Only</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.target === '_blank'}
                                onChange={(e) =>
                                  handleUpdateItemProperty(item.id, {
                                    target: e.target.checked ? '_blank' : '_self',
                                  })
                                }
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                              />
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                Open link in a new tab
                              </span>
                            </label>

                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              className="px-3 py-1 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Menu Settings / Display Locations */}
            {activeMenu && (
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Menu Settings & Display Locations
                </div>
                <div className="space-y-2">
                  {locations.map((loc) => {
                    const isAssigned = loc.assignedMenuId === activeMenu.id;
                    return (
                      <label
                        key={loc.id}
                        className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isAssigned}
                          onChange={(e) => handleToggleLocation(loc.id, e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                        />
                        <div>
                          <div className="font-bold text-xs text-slate-900 dark:text-white">
                            {loc.name}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {loc.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottom Save & Delete Actions */}
            {activeMenu && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleDeleteCurrentMenu}
                  className="px-3.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Menu</span>
                </button>

                <button
                  onClick={handleSaveMenu}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-md shadow-blue-600/30 flex items-center gap-2 transition-all hover:scale-105"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Menu Changes</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
