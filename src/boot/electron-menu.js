import { boot } from 'quasar/wrappers';
import { Platform } from 'quasar';
import { useAuthStore } from 'src/stores/auth-store';
import { useEditorStore } from 'src/stores/editor-store';

export default boot(({ router }) => {
  if (!Platform.is.electron || typeof window.ruzivoElectron === 'undefined') {
    return;
  }

  window.ruzivoElectron.onNavigate((routeName) => {
    if (typeof routeName === 'string' && routeName) {
      router.push({ name: routeName }).catch(() => {});
    }
  });

  window.ruzivoElectron.onMenuAction((payload) => {
    if (payload?.action === 'logout') {
      const authStore = useAuthStore();
      const editorStore = useEditorStore();
      authStore.logout();
      void editorStore.fetchWorkflows();
      router.push({ name: 'login' }).catch(() => {});
      return;
    }
    if (payload?.action === 'reload') {
      window.location.reload();
    }
  });
});
