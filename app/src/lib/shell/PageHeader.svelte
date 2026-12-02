<script lang="ts">
  import { brand } from '$lib/brand';
  export let eyebrow = $brand.shortName;
  export let title: string;
  export let subtitle: string;
</script>

<header class="page-header">
  <p>{eyebrow}</p>
  <h1>{title}</h1>
  <span>{subtitle}</span>
</header>

<style>
  .page-header { margin-bottom: var(--space); }
  p { margin: 0 0 .5rem; color: var(--accent); text-transform: uppercase; letter-spacing: .12em; font-size: .8rem; font-weight: 800; }
  h1 { margin: 0; font-size: clamp(1.8rem, 1.2rem + 2.5vw, 3.75rem); line-height: 1.12; letter-spacing: -.035em; }
  span { display: block; max-width: 65ch; color: var(--muted); font-size: var(--body-size); line-height: var(--reading-line); margin-top: var(--space); }
</style>
