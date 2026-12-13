<script lang="ts">
 import OfficeFeature from './OfficeFeature.svelte';
 import type {Component} from 'svelte';
 let {Chat}:{Chat:Component}=$props();
</script>
<OfficeFeature name="chat"><Chat/></OfficeFeature>
