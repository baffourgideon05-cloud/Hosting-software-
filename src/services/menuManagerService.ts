export interface MenuItem {
  id: string;
  label: string;
  url: string;
  target?: '_self' | '_blank';
  icon?: string;
  badge?: string;
  badgeColor?: string;
  visibility?: 'all' | 'guest' | 'authenticated' | 'admin';
  parentId?: string | null;
  order: number;
  isCustom?: boolean;
}

export interface MenuLocationConfig {
  id: 'primary_navbar' | 'footer_menu' | 'mobile_drawer' | 'quick_tools';
  name: string;
  description: string;
  assignedMenuId: string;
}

export interface MenuStructure {
  id: string;
  name: string;
  slug: string;
  locations: string[];
  items: MenuItem[];
  updatedAt: string;
}

const STORAGE_KEY = 'celoxa_wordpress_menus_v1';
const LOCATIONS_STORAGE_KEY = 'celoxa_menu_locations_v1';

export const DEFAULT_PRIMARY_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item-home',
    label: 'Home',
    url: 'home',
    icon: 'Globe',
    order: 1,
    visibility: 'all',
  },
  {
    id: 'item-dashboard',
    label: 'Client Area',
    url: 'client_portal',
    icon: 'LayoutGrid',
    order: 2,
    visibility: 'all',
  },
  {
    id: 'item-search',
    label: 'Domain Search',
    url: 'search',
    icon: 'Search',
    order: 3,
    visibility: 'all',
  },
  {
    id: 'item-tlds',
    label: 'TLD Directory',
    url: 'tlds',
    icon: 'FolderGit2',
    order: 4,
    visibility: 'all',
  },
  {
    id: 'item-ai',
    label: 'AI Brain',
    url: 'ai_brain',
    icon: 'Sparkles',
    badge: 'AI',
    badgeColor: 'bg-indigo-500 text-white',
    order: 5,
    visibility: 'all',
  },
  {
    id: 'item-bulk',
    label: 'Bulk Tools',
    url: 'bulk',
    icon: 'Layers',
    order: 6,
    visibility: 'all',
  },
  {
    id: 'item-hosting',
    label: 'Hosting Plans',
    url: 'hosting_packages',
    icon: 'Server',
    badge: 'NVMe',
    badgeColor: 'bg-emerald-500 text-white',
    order: 7,
    visibility: 'all',
  },
  {
    id: 'item-domain-hub',
    label: 'Domain Hub',
    url: 'management',
    icon: 'Building2',
    order: 8,
    visibility: 'all',
  },
  {
    id: 'item-academy',
    label: 'Academy',
    url: 'academy',
    icon: 'BookOpen',
    order: 9,
    visibility: 'all',
  },
  {
    id: 'item-blog',
    label: 'Blog',
    url: 'blog',
    icon: 'FileText',
    badge: 'Guides',
    badgeColor: 'bg-blue-500 text-white',
    order: 10,
    visibility: 'all',
  },
  {
    id: 'item-faq',
    label: 'FAQs',
    url: 'faq',
    icon: 'HelpCircle',
    order: 11,
    visibility: 'all',
  },
];

export const DEFAULT_FOOTER_MENU_ITEMS: MenuItem[] = [
  { id: 'f-item-1', label: 'Domain Search', url: 'search', order: 1, visibility: 'all' },
  { id: 'f-item-2', label: 'TLD Directory', url: 'tlds', order: 2, visibility: 'all' },
  { id: 'f-item-3', label: 'cPanel NVMe Hosting', url: 'hosting_packages', order: 3, visibility: 'all' },
  { id: 'f-item-4', label: 'Blog & Articles', url: 'blog', order: 4, visibility: 'all' },
  { id: 'f-item-5', label: 'Frequently Asked Questions', url: 'faq', order: 5, visibility: 'all' },
  { id: 'f-item-6', label: 'Client Dashboard', url: 'client_portal', order: 6, visibility: 'all' },
  { id: 'f-item-7', label: 'Support & Tickets', url: 'client_portal', order: 7, visibility: 'all' },
  { id: 'f-item-8', label: 'Learning Academy', url: 'academy', order: 8, visibility: 'all' },
];

export const AVAILABLE_PAGE_PRESETS = [
  { label: 'Celoxa Home & Cloud Portal', url: 'home', icon: 'Globe', category: 'Pages' },
  { label: 'Client Account Dashboard', url: 'client_portal', icon: 'LayoutGrid', category: 'Pages' },
  { label: 'Domain Search System', url: 'search', icon: 'Search', category: 'Domains' },
  { label: 'TLD Directory Catalog', url: 'tlds', icon: 'FolderGit2', category: 'Domains' },
  { label: 'AI Domain Brain Generator', url: 'ai_brain', icon: 'Sparkles', badge: 'AI', category: 'Domains' },
  { label: 'Bulk Operations Hub', url: 'bulk', icon: 'Layers', category: 'Domains' },
  { label: 'Web Hosting & Cloud VPS', url: 'hosting_packages', icon: 'Server', category: 'Hosting' },
  { label: 'cPanel Control Panel', url: 'client_portal', icon: 'Server', badge: 'cPanel', category: 'Hosting' },
  { label: 'Blog & Guides System', url: 'blog', icon: 'FileText', badge: 'New', category: 'Resources' },
  { label: 'Frequently Asked Questions', url: 'faq', icon: 'HelpCircle', category: 'Resources' },
  { label: 'Learning Hub & Academy', url: 'academy', icon: 'BookOpen', category: 'Resources' },
  { label: 'Domain Infrastructure & Registrar Hub', url: 'management', icon: 'Building2', category: 'Admin' },
  { label: 'Website Backups & DR Studio', url: 'admin_backups', icon: 'FolderArchive', category: 'Admin' },
  { label: 'Hosting Packages Manager', url: 'admin_hosting_packages', icon: 'Server', category: 'Admin' },
  { label: 'FAQ Admin Manager', url: 'admin_faq', icon: 'HelpCircle', category: 'Admin' },
  { label: 'Blog Articles Admin', url: 'admin_blog', icon: 'FileText', category: 'Admin' },
  { label: 'Staff Operations Portal', url: 'staff_portal', icon: 'Headphones', category: 'Admin' },
  { label: 'System Settings Control Panel', url: 'settings', icon: 'Settings', category: 'Admin' },
  { label: 'Visitor Analytics & Trends', url: 'visitor_analytics', icon: 'TrendingUp', category: 'Admin' },
];

class MenuManagerService {
  private menus: MenuStructure[] = [];
  private locations: MenuLocationConfig[] = [];
  private listeners: Array<() => void> = [];

  constructor() {
    this.init();
  }

  private init() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.menus = JSON.parse(stored);
      } else {
        this.resetToDefaults();
        return;
      }
    } catch (e) {
      this.resetToDefaults();
      return;
    }

    try {
      const locStored = localStorage.getItem(LOCATIONS_STORAGE_KEY);
      if (locStored) {
        this.locations = JSON.parse(locStored);
      } else {
        this.locations = this.getDefaultLocations();
      }
    } catch (e) {
      this.locations = this.getDefaultLocations();
    }
  }

  private getDefaultLocations(): MenuLocationConfig[] {
    return [
      {
        id: 'primary_navbar',
        name: 'Primary Header Navbar',
        description: 'Main horizontal navigation bar shown at the top of all pages',
        assignedMenuId: 'primary-menu',
      },
      {
        id: 'footer_menu',
        name: 'Footer Navigation',
        description: 'Links rendered in the website footer across columns',
        assignedMenuId: 'footer-menu',
      },
      {
        id: 'mobile_drawer',
        name: 'Mobile Menu Drawer',
        description: 'Slide-out navigation menu for mobile devices and tablets',
        assignedMenuId: 'primary-menu',
      },
      {
        id: 'quick_tools',
        name: 'Quick Tools Dropdown',
        description: 'Mega menu site directory popup',
        assignedMenuId: 'primary-menu',
      },
    ];
  }

  public getMenus(): MenuStructure[] {
    return this.menus;
  }

  public getMenuById(id: string): MenuStructure | undefined {
    return this.menus.find((m) => m.id === id);
  }

  public getMenuByLocation(locationId: 'primary_navbar' | 'footer_menu' | 'mobile_drawer' | 'quick_tools'): MenuItem[] {
    const loc = this.locations.find((l) => l.id === locationId);
    const assignedId = loc ? loc.assignedMenuId : 'primary-menu';
    const menu = this.getMenuById(assignedId) || this.menus[0];
    return menu ? [...menu.items].sort((a, b) => a.order - b.order) : DEFAULT_PRIMARY_MENU_ITEMS;
  }

  public getLocations(): MenuLocationConfig[] {
    return this.locations;
  }

  public saveMenu(updatedMenu: MenuStructure): void {
    const idx = this.menus.findIndex((m) => m.id === updatedMenu.id);
    updatedMenu.updatedAt = new Date().toISOString();
    if (idx >= 0) {
      this.menus[idx] = updatedMenu;
    } else {
      this.menus.push(updatedMenu);
    }
    this.persist();
  }

  public createMenu(name: string): MenuStructure {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newMenu: MenuStructure = {
      id: `menu-${Date.now()}`,
      name,
      slug,
      locations: [],
      items: [],
      updatedAt: new Date().toISOString(),
    };
    this.menus.push(newMenu);
    this.persist();
    return newMenu;
  }

  public deleteMenu(menuId: string): boolean {
    if (this.menus.length <= 1) {
      return false; // Prevent deleting the last remaining menu
    }
    this.menus = this.menus.filter((m) => m.id !== menuId);
    // Unassign locations
    this.locations.forEach((loc) => {
      if (loc.assignedMenuId === menuId) {
        loc.assignedMenuId = this.menus[0].id;
      }
    });
    this.persist();
    return true;
  }

  public setLocationAssignment(locationId: string, menuId: string): void {
    const loc = this.locations.find((l) => l.id === locationId);
    if (loc) {
      loc.assignedMenuId = menuId;
      this.persist();
    }
  }

  public addItemToMenu(menuId: string, item: Omit<MenuItem, 'id' | 'order'>): MenuItem {
    const menu = this.getMenuById(menuId);
    if (!menu) throw new Error('Menu not found');
    const newItem: MenuItem = {
      ...item,
      id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      order: menu.items.length + 1,
    };
    menu.items.push(newItem);
    this.saveMenu(menu);
    return newItem;
  }

  public updateMenuItem(menuId: string, itemId: string, updates: Partial<MenuItem>): void {
    const menu = this.getMenuById(menuId);
    if (!menu) return;
    const item = menu.items.find((i) => i.id === itemId);
    if (item) {
      Object.assign(item, updates);
      this.saveMenu(menu);
    }
  }

  public deleteMenuItem(menuId: string, itemId: string): void {
    const menu = this.getMenuById(menuId);
    if (!menu) return;
    menu.items = menu.items.filter((i) => i.id !== itemId);
    // Recalculate orders
    menu.items.forEach((item, index) => {
      item.order = index + 1;
    });
    this.saveMenu(menu);
  }

  public reorderMenuItems(menuId: string, newItems: MenuItem[]): void {
    const menu = this.getMenuById(menuId);
    if (!menu) return;
    newItems.forEach((item, index) => {
      item.order = index + 1;
    });
    menu.items = newItems;
    this.saveMenu(menu);
  }

  public resetToDefaults(): void {
    this.menus = [
      {
        id: 'primary-menu',
        name: 'Primary Navigation (WordPress Default)',
        slug: 'primary-navigation',
        locations: ['primary_navbar', 'mobile_drawer', 'quick_tools'],
        items: JSON.parse(JSON.stringify(DEFAULT_PRIMARY_MENU_ITEMS)),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'footer-menu',
        name: 'Footer Links Menu',
        slug: 'footer-menu',
        locations: ['footer_menu'],
        items: JSON.parse(JSON.stringify(DEFAULT_FOOTER_MENU_ITEMS)),
        updatedAt: new Date().toISOString(),
      },
    ];
    this.locations = this.getDefaultLocations();
    this.persist();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.menus));
      localStorage.setItem(LOCATIONS_STORAGE_KEY, JSON.stringify(this.locations));
    } catch (e) {
      console.error('Failed to persist menus to localStorage', e);
    }
    this.notify();
  }

  private notify() {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error notifying menu listener', e);
      }
    });
  }
}

export const menuManagerService = new MenuManagerService();
