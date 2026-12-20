import { onBeforeUnmount, onMounted, type Ref } from 'vue';

/**
 * Fades `.tx-reveal` elements in as they scroll into view. Elements are hidden only
 * after this runs (the root gets `tx-reveal-ready`), so the page reads fine without
 * script, and anything already on screen shows at once.
 */
export function useReveal(root: Ref<HTMLElement | null>) {
  let observer: IntersectionObserver | null = null;

  onMounted(() => {
    const element = root.value;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer?.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    element.querySelectorAll('.tx-reveal').forEach(node => observer?.observe(node));
    element.classList.add('tx-reveal-ready');
  });

  onBeforeUnmount(() => observer?.disconnect());
}
