import { boot } from 'quasar/wrappers';

/**
 * `v-reveal` fades/slides an element in once it scrolls into view.
 * Usage: `v-reveal` or `v-reveal="{ delay: 120 }"` for staggered lists.
 */
const observers = new WeakMap();

function mounted(el, binding) {
  const delay = binding.value?.delay ?? 0;
  el.classList.add('v-reveal');
  if (delay) {
    el.style.transitionDelay = `${delay}ms`;
  }

  if (typeof IntersectionObserver === 'undefined') {
    el.classList.add('v-reveal--visible');
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        el.classList.add('v-reveal--visible');
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });

  observer.observe(el);
  observers.set(el, observer);
}

function unmounted(el) {
  observers.get(el)?.disconnect();
  observers.delete(el);
}

export default boot(({ app }) => {
  app.directive('reveal', { mounted, unmounted });
});
