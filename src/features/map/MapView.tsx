import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { inArea, queryVisible, type Area } from '../../data/queries';
import { useLive } from '../../data/useLive';
import { useAreaFilter, useSettings } from '../../app/providers';
import { ArticleRow } from '../../ui/ArticleRow';
import { m } from '../../ui/motion';
import { CONTINENTS } from './continents';
import type { Article } from '../../data/models';

interface Place { label: string; lat: number; lng: number; items: Article[] }

export default function MapView() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { language } = useSettings();
  const { area, setArea } = useAreaFilter();
  const articles = useLive(() => queryVisible(), []);
  const sources = useLive(() => db.sources.toArray(), []);
  const smap = useMemo(() => new Map((sources ?? []).map((s) => [s.id, s])), [sources]);

  const places = useMemo(() => {
    const byLabel = new Map<string, Place>();
    for (const a of articles ?? []) {
      if (!a.geo) continue;
      const p = byLabel.get(a.geo.label) ?? { label: a.geo.label, lat: a.geo.lat, lng: a.geo.lng, items: [] };
      p.items.push(a);
      byLabel.set(a.geo.label, p);
    }
    return [...byLabel.values()];
  }, [articles]);

  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const rect = useRef<L.Rectangle | null>(null);
  const [selected, setSelected] = useState<Place | null>(null);
  const [drawing, setDrawing] = useState<0 | 1 | 2>(0); // 0 spento, 1 attende il primo angolo, 2 il secondo
  const corner = useRef<L.LatLng | null>(null);
  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const [pending, setPending] = useState<Area | null>(null);

  // Crea la mappa una sola volta.
  useEffect(() => {
    if (!el.current || mapRef.current) return;
    const map = L.map(el.current, { worldCopyJump: true, minZoom: 1, zoomControl: true }).setView([30, 10], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    markers.current = L.layerGroup().addTo(map);
    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (drawingRef.current === 1) {
        corner.current = ev.latlng;
        setDrawing(2);
      } else if (drawingRef.current === 2 && corner.current) {
        const b = L.latLngBounds(corner.current, ev.latlng);
        setPending({ bounds: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()], label: undefined });
        setDrawing(0);
        corner.current = null;
      }
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Pin: un cerchio numerato per ogni luogo.
  useEffect(() => {
    const layer = markers.current;
    if (!layer) return;
    layer.clearLayers();
    for (const p of places) {
      const size = 28 + Math.min(p.items.length, 5) * 3;
      const icon = L.divIcon({ className: '', html: `<div class="pin" style="width:${size}px;height:${size}px">${p.items.length}</div>`, iconSize: [size, size] });
      const mk = L.marker([p.lat, p.lng], { icon, title: t('map.pin', { place: p.label, count: p.items.length }), alt: t('map.pin', { place: p.label, count: p.items.length }), keyboard: true });
      mk.on('click', () => setSelected(p));
      mk.addTo(layer);
    }
  }, [places, t]);

  // Rettangolo dell'area in uso (filtro attivo o in attesa).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    rect.current?.remove();
    const a = pending ?? area;
    if (a) {
      const [s, w, n, e] = a.bounds;
      rect.current = L.rectangle([[s, w], [n, e]], { color: '#8a1c1c', weight: 2, fillOpacity: 0.08, interactive: false }).addTo(map);
    }
  }, [area, pending]);

  const apply = (a: Area) => {
    setArea(a);
    setPending(null);
    nav('/');
  };
  const useView = () => {
    const b = mapRef.current!.getBounds();
    setPending({ bounds: [Math.max(-85, b.getSouth()), Math.max(-180, b.getWest()), Math.min(85, b.getNorth()), Math.min(180, b.getEast())], labelKey: 'map.viewArea' });
  };
  const count = pending ? (articles ?? []).filter((a) => inArea(a, pending)).length : 0;
  const status = drawing === 1 ? t('map.drawStep1') : drawing === 2 ? t('map.drawStep2') : t('map.hint');

  return (
    <div className="map-wrap">
      <div className="map-tools">
        <div className="chips" role="group" aria-label={t('map.continents')}>
          {CONTINENTS.map((c) => (
            <button key={c.id} className="chip" aria-pressed={area?.labelKey === `map.world.${c.id}`}
              onClick={() => setPending({ bounds: c.bounds, labelKey: `map.world.${c.id}` })}>
              {t(`map.world.${c.id}`)}
            </button>
          ))}
        </div>
        <div className="chips">
          <button className="chip" aria-pressed={drawing > 0} onClick={() => { setDrawing(drawing ? 0 : 1); corner.current = null; }}>{t('map.draw')}</button>
          <button className="chip" onClick={useView}>{t('map.useView')}</button>
          {(area || pending) && <button className="chip" onClick={() => { setArea(null); setPending(null); }}>{t('map.clear')}</button>}
        </div>
        <div className="muted" role="status" aria-live="polite" style={{ fontSize: '0.85rem' }}>
          {pending ? `${pending.labelKey ? t(pending.labelKey) : t('map.customArea')} · ${t('sections.count', { count })}` : area ? t('map.applied', { label: area.labelKey ? t(area.labelKey) : t('map.customArea') }) : status}
          {pending && <> <button className="btn small primary" onClick={() => apply(pending)}>{t('map.apply')}</button></>}
        </div>
      </div>
      <div className="map-canvas" ref={el} role="application" aria-label={t('map.mapLabel')} data-testid="map" />
      {selected && (
        <m.section className="sheet" aria-label={t('map.linked', { place: selected.label })} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <h2 style={{ flex: 1 }}>{t('map.linked', { place: selected.label })}</h2>
            <button className="btn small" onClick={() => setSelected(null)} aria-label={t('common.close')}>✕</button>
          </div>
          <ul className="rows">
            {selected.items.map((a) => <ArticleRow key={a.id} article={a} source={smap.get(a.sourceId)} lang={language} />)}
          </ul>
        </m.section>
      )}
    </div>
  );
}
