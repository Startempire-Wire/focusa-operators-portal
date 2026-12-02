<script lang="ts">
  export let eyebrow = 'Focusa Portal';
  export let title: string;
  export let subtitle: string;
</script>

<header class="page-header">
  <p>{eyebrow}</p>
  <h1>{title}</h1>
  <span>{subtitle}</span>
</header>

<style>
  .page-header { margin-bottom: 1.5rem; }
  p { margin: 0 0 .55rem; color: #9df2d8; text-transform: uppercase; letter-spacing: .16em; font-size: .76rem; font-weight: 800; }
  h1 { margin: 0; font-size: clamp(2.4rem, 6vw, 5rem); line-height: .92; letter-spacing: -.055em; }
  span { display: block; max-width: 58rem; color: #b8c5d8; font-size: 1.08rem; line-height: 1.55; margin-top: 1rem; }
</style>
