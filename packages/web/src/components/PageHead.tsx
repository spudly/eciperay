import type {PageHeadConfig} from '@eciperay/client';

type PageHeadProps = {config: PageHeadConfig};

// Renders a shared PageHeadConfig (#414, @eciperay/client pageHead)
// as document head elements. React hoists <title>, <meta>, and
// <link> into the document head wherever they render — including
// during server rendering (#984) — so the same component produces
// the page's head in the SSR document and keeps it current across
// client navigations, with no DOM effects. The config is the single
// source for the page's tags: a field the config omits renders no
// element at all (no fabricated share image, no canonical for pages
// that do not declare one).
export const PageHead = ({config}: PageHeadProps) => (
  <>
    <title>{config.title}</title>
    <meta
      name="robots"
      content={config.robots}
    />
    {config.description ? (
      <meta
        name="description"
        content={config.description}
      />
    ) : null}
    {config.canonicalUrl ? (
      <link
        rel="canonical"
        href={config.canonicalUrl}
      />
    ) : null}
    {config.openGraph ? (
      <>
        <meta
          property="og:title"
          content={config.openGraph.title}
        />
        <meta
          property="og:description"
          content={config.openGraph.description}
        />
        <meta
          property="og:url"
          content={config.openGraph.url}
        />
        <meta
          property="og:type"
          content={config.openGraph.type}
        />
        {config.openGraph.imageUrl ? (
          <meta
            property="og:image"
            content={config.openGraph.imageUrl}
          />
        ) : null}
      </>
    ) : null}
    {config.twitter ? (
      <>
        <meta
          name="twitter:card"
          content={config.twitter.card}
        />
        <meta
          name="twitter:title"
          content={config.twitter.title}
        />
        <meta
          name="twitter:description"
          content={config.twitter.description}
        />
        {config.twitter.imageUrl ? (
          <meta
            name="twitter:image"
            content={config.twitter.imageUrl}
          />
        ) : null}
      </>
    ) : null}
  </>
);
