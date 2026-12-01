<script lang="ts">
  // Barre d'attente des cartes qui préchargent leurs sons (manche, clavier) : remplissage violet selon
  // le nombre de sons prêts, reflet qui glisse pour montrer que ça travaille entre deux fichiers.
  import type { Lang } from '../lib/i18n';

  let { lang, loaded, total }: { lang: Lang; loaded: number; total: number } = $props();
  const label = { fr: 'Préparation du son', en: 'Loading the sound' };
</script>

<div class="loading" role="status">
  <span class="loading__bar"><span class="loading__fill" style="transform: scaleX({total ? loaded / total : 0})"></span></span>
  <span class="mono">{label[lang]} · {loaded} / {total || '…'}</span>
</div>

<style>
  .loading {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 24px;
    font-size: 12px;
    color: var(--muted);
  }
  .loading__bar {
    position: relative;
    flex: 1;
    height: 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    overflow: hidden;
  }
  .loading__fill {
    position: absolute;
    inset: 0;
    background: var(--accent);
    transform-origin: left;
    transition: transform var(--dur-base) var(--ease-out);
  }
  .loading__bar::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    background: linear-gradient(90deg, transparent, var(--ripple-light), transparent);
    animation: loading-shimmer 1.1s var(--ease-out) infinite;
  }
  @keyframes loading-shimmer {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(250%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .loading__bar::after {
      animation: none;
    }
  }
</style>
