import { useRoute } from 'vue-router';

export const dashboardMenuItems = [
  {
    icon: 'dashboard',
    label: 'Dashboard',
    separator: true,
    path: 'dashboard',
  },
  {
    icon: 'insights',
    label: 'Workflows',
    path: 'workflows',
  },
  {
    icon: 'folder',
    label: 'Documents',
    separator: true,
    path: 'documents',
  },
  {
    icon: 'school',
    iconColor: 'primary',
    label: 'Knowledge',
    separator: false,
    path: 'knowledgebase',
  },
  {
    icon: 'person',
    label: 'Profile',
    separator: false,
    path: 'profile',
  },
];

const activeRouteGroups = {
  workflows: ['workflows', 'editor'],
  profile: ['profile'],
  knowledgebase: ['knowledgebase'],
  documents: ['documents'],
  dashboard: ['dashboard'],
};

/**
 * Drawer / desktop menu state for dashboard routes (shared by DashboardLayout and ElectronLayout).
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
