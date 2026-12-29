import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Download, Mountain, Navigation, Route as RouteIcon } from 'lucide-react';

import { Badge, Button, Card, CenteredSpinner, Chip, EmptyState, SearchField } from '@/components/ui';
import { BackLink, PageHeader } from '@/components/layout/Page';
import { AdBanner } from '@/features/ads/components/AdBanner';
import { Seo } from '@/components/Seo';
import { MapView, type MapPoint } from '@/components/MapView';
import { fetchTrail, fetchTrails } from '@/lib/api';
import { track } from '@/lib/analytics';
import { trackTrailFilter } from '@/features/trails/analytics';
import { normalizeSearchText } from '@/lib/format';
import type { TrailStatus, TrailSummary } from '@/lib/types';

const DIFFICULTIES = ['', 'easy', 'moderate', 'hard'];
const SHAPES = ['', 'circular', 'linear'];

const DISTANCE_RANGES: { key: string; minLength?: number; maxLength?: number }[] = [
  { key: 'all' },
  { key: 'short', maxLength: 5 },
  { key: 'mid', minLength: 5, maxLength: 10 },
  { key: 'long', minLength: 10 },
];

function difficultyTone(difficulty: string): 'success' | 'warning' | 'danger' | 'neutral' {
  const d = difficulty.toLowerCase();
  if (d.includes('eas') || d.includes('fácil') || d.includes('facil')) return 'success';
  if (d.includes('mod')) return 'warning';
  if (d.includes('hard') || d.includes('dif')) return 'danger';
  return 'neutral';
}

const OFFICIAL_STATUS_URL = 'https://trails.visitazores.com/en/alerts';

function TrailStatusBadge({ status }: { status?: TrailStatus }) {
  const { t } = useTranslation();
  if (status === 'closed') return <Badge tone="danger">{t('trailStatusClosed')}</Badge>;
  if (status === 'maintenance') return <Badge tone="warning">{t('trailStatusMaintenance')}</Badge>;
  return null;
}

/** We only relay closures, so every reader is sent to the official list before walking. */
function OfficialStatusNote({ url }: { url?: string | null }) {
  const { t } = useTranslation();
  return (
    <p className="mb-4 text-sm text-muted">
      {t('trailStatusCheckFirst')}{' '}
      <a
        href={url ?? OFFICIAL_STATUS_URL}
        target="_blank"
        rel="noreferrer"
        className="font-semibold underline"
        onClick={() => track('trails', 'engage', { action: 'official_status' })}
      >
        {t('trailStatusOfficialLink')}
      </a>
    </p>
  );
}

function TrailCard({ trail }: { trail: TrailSummary }) {
  const { t } = useTranslation();
  return (
    <Link to={`/trails/${trail.id}`}>
      <Card className="flex h-full flex-col overflow-hidden transition hover:border-outline">
        <div className="aspect-[3/2] w-full overflow-hidden bg-surface-variant">
          {trail.mapImageUrl ? (
            <img src={trail.mapImageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="flex h-full items-center justify-center text-muted"><Mountain size={32} /></div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="font-bold leading-snug text-content">{trail.name}</h3>
          <p className="text-xs text-muted">
            {trail.sourceRef ? `${trail.sourceRef} · ` : ''}
            {trail.distanceKm != null ? `${trail.distanceKm} km` : ''}
            {trail.durationMin ? ` · ${Math.round(trail.durationMin / 60)}h` : ''}
          </p>
          <div className="mt-auto flex flex-wrap gap-2">
            <TrailStatusBadge status={trail.status} />
            <Badge tone={difficultyTone(trail.difficulty)}>
              {t(`trailsDifficulty_${trail.difficulty}`, { defaultValue: trail.difficulty })}
            </Badge>
            {trail.shape ? (
              <Badge tone="neutral">{t(`trailsShape_${trail.shape}`, { defaultValue: trail.shape })}</Badge>
            ) : null}
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function TrailsPage() {
  const { t } = useTranslation();
  const [difficulty, setDifficulty] = useState('');
  const [shape, setShape] = useState('');
  const [distance, setDistance] = useState('all');
  const [query, setQuery] = useState('');

  const range = DISTANCE_RANGES.find((r) => r.key === distance);
  const trails = useQuery({
    queryKey: ['trails', difficulty, shape, distance],
    queryFn: () =>
      fetchTrails({
        difficulty: difficulty || undefined,
        shape: shape || undefined,
        minLength: range?.minLength,
        maxLength: range?.maxLength,
        limit: 100,
      }),
  });

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query);
    return (trails.data?.trails ?? []).filter((tr) => !q || normalizeSearchText(tr.name).includes(q));
  }, [trails.data, query]);

  useEffect(() => {
    if (!trails.isLoading) {
      track('trails', 'view', { screen: 'list' });
    }
  }, [trails.isLoading]);

  const applyDifficulty = (d: string) => {
    setDifficulty(d);
    trackTrailFilter({
      difficulty: d || undefined,
      shape: shape || undefined,
      minLength: range?.minLength,
      maxLength: range?.maxLength,
    });
  };

  const applyShape = (s: string) => {
    setShape(s);
    trackTrailFilter({
      difficulty: difficulty || undefined,
      shape: s || undefined,
      minLength: range?.minLength,
      maxLength: range?.maxLength,
    });
  };

  const applyDistance = (key: string) => {
    setDistance(key);
    const nextRange = DISTANCE_RANGES.find((r) => r.key === key);
    trackTrailFilter({
      difficulty: difficulty || undefined,
      shape: shape || undefined,
      minLength: nextRange?.minLength,
      maxLength: nextRange?.maxLength,
    });
  };

  return (
    <>
      <Seo modulePath="/trails" />
      <PageHeader title={t('navBarTrailsLabel')} subtitle={trails.data?.attribution} />
      {trails.data?.trails.some((tr) => tr.statusUrl) ? <OfficialStatusNote /> : null}

      <div className="mb-5 flex flex-col gap-3">
        <SearchField
          placeholder={t('trailsSearchPlaceholder', { defaultValue: 'Search trails…' })}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-md"
        />
        <div className="flex flex-wrap gap-2">
          {DIFFICULTIES.map((d) => (
            <Chip
              key={d}
              label={d ? t(`trailsDifficulty_${d}`, { defaultValue: d }) : t('trailsFilterAll')}
              active={difficulty === d}
              onClick={() => applyDifficulty(d)}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {SHAPES.map((s) => (
            <Chip
              key={s}
              label={s ? t(`trailsShape_${s}`, { defaultValue: s }) : t('trailsFilterAll')}
              active={shape === s}
              onClick={() => applyShape(s)}
            />
          ))}
          <span className="mx-1 w-px self-stretch bg-border" />
          {DISTANCE_RANGES.map((r) => (
            <Chip
              key={r.key}
              label={r.key === 'all' ? t('trailsFilterAll') : t(`trailsDistance_${r.key}`)}
              active={distance === r.key}
              onClick={() => applyDistance(r.key)}
            />
          ))}
        </div>
      </div>

      <div className="mb-5 empty:hidden">
        <AdBanner on="trails" slot="top" content={!trails.isLoading && filtered.length > 0} />
      </div>

      {trails.isLoading ? (
        <CenteredSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Mountain} title={t('trailsEmpty', { defaultValue: 'No trails found' })} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tr) => (
            <TrailCard key={tr.id} trail={tr} />
          ))}
        </div>
      )}
    </>
  );
}

export function TrailDetailPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const trailId = Number(id);
  const trail = useQuery({
    queryKey: ['trail', trailId],
    queryFn: () => fetchTrail(trailId),
    enabled: Number.isFinite(trailId),
  });

  useEffect(() => {
    if (trail.data) {
      track('trails', 'view', {
        trail_id: trail.data.id,
        difficulty: trail.data.difficulty || undefined,
      });
    }
  }, [trail.data?.id, trail.data?.difficulty]);

  useEffect(() => {
    const data = trail.data;
    if (!data) return;
    const hasMap = (data.waypoints?.length ?? 0) > 0 || data.startLat != null;
    if (hasMap) {
      track('trails', 'map_open', { trail_id: data.id });
    }
  }, [trail.data?.id, trail.data?.waypoints?.length, trail.data?.startLat]);

  if (trail.isLoading) return <CenteredSpinner />;
  if (!trail.data) {
    return (
      <>
        <BackLink to="/trails" label={t('navBarTrailsLabel')} />
        <EmptyState icon={Mountain} title={t('trailNotFound', { defaultValue: 'Trail not found' })} />
      </>
    );
  }

  const d = trail.data;
  const description = i18n.language.startsWith('pt') ? d.descriptionPt || d.descriptionEn : d.descriptionEn || d.descriptionPt;
  const waypoints: MapPoint[] = (d.waypoints ?? []).map((w, i) => ({ id: i, lat: w.lat, lng: w.lng, popup: w.name }));
  if (d.startLat != null && d.startLng != null) {
    waypoints.unshift({ id: 'start', lat: d.startLat, lng: d.startLng, color: '#b91c1c' });
  }

  return (
    <>
      <Seo title={d.name} description={(description || d.name).slice(0, 200)} image={d.mapImageUrl} type="article" />
      <BackLink to="/trails" label={t('navBarTrailsLabel')} />
      <PageHeader
        title={d.name}
        subtitle={d.sourceRef}
        actions={
          d.startLat != null && d.startLng != null ? (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${d.startLat},${d.startLng}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => track('trails', 'engage', { action: 'get_directions', trail_id: d.id })}
            >
              <Button variant="outline" size="sm" icon={Navigation}>{t('trailDirections', { defaultValue: 'Directions' })}</Button>
            </a>
          ) : null
        }
      />

      {d.statusUrl ? <OfficialStatusNote url={d.statusUrl} /> : null}

      <div className="mb-4 flex flex-wrap gap-2">
        <TrailStatusBadge status={d.status} />
        <Badge tone={difficultyTone(d.difficulty)}>
          {t(`trailsDifficulty_${d.difficulty}`, { defaultValue: d.difficulty })}
        </Badge>
        {d.distanceKm != null ? <Badge tone="neutral"><RouteIcon size={13} /> {d.distanceKm} km</Badge> : null}
        {d.shape ? <Badge tone="neutral">{t(`trailsShape_${d.shape}`, { defaultValue: d.shape })}</Badge> : null}
        {d.durationMin ? <Badge tone="neutral">{Math.round(d.durationMin / 60)}h</Badge> : null}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1fr]">
        <div>
          {description ? <p className="whitespace-pre-line text-content">{description}</p> : null}
          {d.nearestStop ? (
            <Card className="mt-4 p-4">
              <p className="text-xs font-semibold text-muted">{t('trailNearestStop', { defaultValue: 'Nearest bus stop' })}</p>
              <p className="font-bold text-content">{d.nearestStop.name}</p>
              <p className="text-sm text-muted">{d.nearestStop.distanceKm.toFixed(1)} km</p>
            </Card>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {d.gpxUrl ? (
              <a
                href={d.gpxUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => track('trails', 'download', { kind: 'gpx', trail_id: d.id })}
              >
                <Button variant="outline" size="sm" icon={Download}>GPX</Button>
              </a>
            ) : null}
            {d.kmlUrl ? (
              <a
                href={d.kmlUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => track('trails', 'download', { kind: 'kml', trail_id: d.id })}
              >
                <Button variant="outline" size="sm" icon={Download}>KML</Button>
              </a>
            ) : null}
          </div>
          {d.attribution ? <p className="mt-4 text-xs text-muted">{d.attribution}</p> : null}
        </div>

        {waypoints.length > 0 ? (
          <Card className="h-[420px] overflow-hidden">
            <MapView points={waypoints} zoom={12} />
          </Card>
        ) : d.mapImageUrl ? (
          <img src={d.mapImageUrl} alt="" className="w-full rounded-2xl border border-border object-cover" />
        ) : null}
      </div>
    </>
  );
}
