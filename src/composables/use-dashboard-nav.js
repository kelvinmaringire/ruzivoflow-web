import { useRoute } from 'vue-router';

/** Header nav items for the desktop-app dashboard shell. */
export const dashboardMenuItems = [
  {
    icon: 'account_tree',
    label: 'Editor',
    path: 'editor-home',
  },
  {
    icon: 'list_alt',
    label: 'Workflows',
    path: 'workflows',
  },
  {
    icon: 'folder',
    label: 'Documents',
    path: 'documents',
  },
  {
    icon: 'person',
    label: 'Profile',
    path: 'profile',
  },
];

const activeRouteGroups = {
  'editor-home': ['editor-home', 'editor'],
  workflows: ['workflows'],
  profile: ['profile'],
  documents: ['documents'],
};

/**
 * Header menu state for dashboard routes (DashboardLayout).
 */
export function useDashboardNav() {
  const route = useRoute();

  function isMenuItemActive(menuItem) {
    const current = route?.name;
    if (!current) return false;

    const normalizedCurrent = String(current);
    const isActive = (menuPath) => {
      const group = activeRouteGroups[menuPath];
      if (Array.isArray(group)) return group.includes(normalizedCurrent);
      return menuPath === normalizedCurrent;
    };

    const firstMatchIdx = dashboardMenuItems.findIndex((m) => isActive(m.path));
    return firstMatchIdx >= 0 && dashboardMenuItems.indexOf(menuItem) === firstMatchIdx;
  }

  return {
    menuList: dashboardMenuItems,
    isMenuItemActive,
  };
}
