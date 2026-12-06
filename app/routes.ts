import { type RouteConfig, index, route } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('search', 'routes/search.tsx'),
  route('search/status', 'routes/searchStatus.tsx'),
  route('media/deletions', 'routes/mediaDeletions.tsx'),
  route('media/audit', 'routes/mediaAudit.tsx'),
  route('anime/:year?/:quarter?', 'routes/broadcast.tsx'),
  route('series/:seriesId', 'routes/series.tsx'),
  route('series', 'routes/seriesList.tsx'),
  route('people', 'routes/people.tsx'),
  route('people/:personId', 'routes/person.tsx'),
  route('studios/:personId', 'routes/person.tsx', { id: 'studio-detail' }),
  route('episode/:episodeId', 'routes/episode.tsx')
] satisfies RouteConfig
