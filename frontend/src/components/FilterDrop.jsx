import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api';
import { freshFilters } from '../helpers';
import Platform from './Platform';
import LoadError from './LoadError';

const keys = { Consoles: 'platform', Developers: 'developer', Genres: 'genre' };
const years = Array.from({ length: 39 }, (_, i) => 1974 + i);

export default function FilterDrop() {
  const { filters, setFilters, categories, setCategories } = useOutletContext();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (categories || error) return;
    const controller = new AbortController();
    const { signal } = controller;
    api('/home/guest', { signal })
      .then((data) => setCategories(data.categoryData.allData))
      .catch(() => {
        if (!signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [categories, setCategories, error]);

  function toggle(key, id) {
    setFilters((prev) => {
      const values = prev[key];
      return {
        ...prev,
        [key]: values.includes(id) ? values.filter((v) => v !== id) : [...values, id],
      };
    });
  }

  return (
    <section className="panel max-h-[60dvh] space-y-3 overflow-auto p-4" aria-label="Game filters">
      {error && <LoadError message="We couldn’t load the filters." onRetry={() => setError(false)} />}
      {categories?.map(({ category, array }) => {
        const key = keys[category];
        return (
          <details key={key} className="border-b border-border pb-3">
            <summary className="cursor-pointer font-bold">
              {category === 'Consoles' ? 'Original console' : category} ({filters[key].length})
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {array.map((item) => (
                <button
                  className="secondary"
                  key={item.id}
                  aria-pressed={filters[key].includes(item.id)}
                  onClick={() => toggle(key, item.id)}
                >
                  {key === 'platform' ? (
                    <Platform name={item.name} label={item.displayabbrev} />
                  ) : (
                    item.name
                  )}
                </button>
              ))}
            </div>
          </details>
        );
      })}
      <div className="flex flex-wrap items-center gap-2">
        {['minyear', 'maxyear'].map((key, i) => (
          <select
            key={key}
            aria-label={i ? 'Latest year' : 'Earliest year'}
            value={filters[key]}
            onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
          >
            <option value="">{i ? 'Any end' : 'Any start'}</option>
            {years.map((year) => (
              <option
                key={year}
                disabled={
                  i ? year < Number(filters.minyear) : year > Number(filters.maxyear || Infinity)
                }
              >
                {year}
              </option>
            ))}
          </select>
        ))}
        <button className="secondary" onClick={() => setFilters(freshFilters())}>
          Clear all
        </button>
      </div>
    </section>
  );
}
