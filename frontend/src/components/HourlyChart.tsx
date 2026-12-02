import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'
import { useEffect, useRef } from 'react'

import type { Dashboard } from '../api/bookings'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Bookings by start time. The same data is available as a table. */
export function HourlyChart({ data }: { data: Dashboard['hourly'] }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvas.current) return
    const text = cssVar('--color-text-muted')
    const font = { family: getComputedStyle(document.body).fontFamily }
    const chart = new Chart(canvas.current, {
      type: 'bar',
      data: {
        labels: data.map((item) => item.time),
        datasets: [
          {
            label: 'Reservas',
            data: data.map((item) => item.count),
            backgroundColor: cssVar('--color-primary'),
            borderRadius: { topLeft: 4, topRight: 4 },
            maxBarThickness: 24,
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: text, font } },
          y: {
            beginAtZero: true,
            suggestedMax: 4,
            border: { display: false },
            grid: { color: cssVar('--color-border') },
            ticks: { color: text, font, precision: 0 },
          },
        },
      },
    })
    return () => chart.destroy()
  }, [data])

  return (
    <>
      <div className="dashboard__chart">
        <canvas ref={canvas} role="img" aria-label="Gráfico de reservas por hora de inicio" />
      </div>
      <details className="dashboard__table">
        <summary>Ver datos en tabla</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Hora</th>
              <th scope="col">Reservas</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.time}>
                <td>{item.time}</td>
                <td>{item.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}
