
type TrendItem = {
  date: string
  count: number
}

type SummaryItem = {
  name: string
  value: number
}

type Props = {
  disruptionTrend: TrendItem[]
  severityData: SummaryItem[]
  routeModeData: SummaryItem[]
  overviewLoading: boolean
}

const chartColors = ['#4f8cff', '#9275e8', '#20b8a5', '#e9a23b', '#e36b78']

function AreaChartSvg({ data }: { data: TrendItem[] }) {
  const width = 640
  const height = 260
  const left = 38
  const right = 12
  const top = 16
  const bottom = 34
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const maxValue = Math.max(1, ...data.map((item) => item.count))
  const yMax = Math.ceil(maxValue / 4) * 4 || 4

  const points = data.map((item, index) => {
    const x = left + (data.length === 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth)
    const y = top + plotHeight - (item.count / yMax) * plotHeight
    return { x, y, ...item }
  })

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')

  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} ${top + plotHeight} L ${points[0].x} ${top + plotHeight} Z`
    : ''

  const labelStep = Math.max(1, Math.ceil(data.length / 6))

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height="260"
      preserveAspectRatio="none"
      role="img"
      aria-label="Disruption activity over time"
    >
      <defs>
        <linearGradient id="disruptionFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4f8cff" stopOpacity="0.35" />
          <stop offset="95%" stopColor="#4f8cff" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 1, 2, 3, 4].map((step) => {
        const y = top + (plotHeight / 4) * step
        const value = yMax - (yMax / 4) * step

        return (
          <g key={step}>
            <line
              x1={left}
              x2={width - right}
              y1={y}
              y2={y}
              stroke="#e6ebf2"
              strokeDasharray="3 3"
            />
            <text
              x={left - 9}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#8995a6"
            >
              {value}
            </text>
          </g>
        )
      })}

      {points.length > 0 && (
        <>
          <path d={areaPath} fill="url(#disruptionFill)" />
          <path
            d={linePath}
            fill="none"
            stroke="#4f8cff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((point) => (
            <circle key={point.date} cx={point.x} cy={point.y} r="3" fill="#4f8cff">
              <title>{`${point.date}: ${point.count} disruptions`}</title>
            </circle>
          ))}
        </>
      )}

      {points.map((point, index) =>
        index % labelStep === 0 || index === points.length - 1 ? (
          <text
            key={`label-${point.date}`}
            x={point.x}
            y={height - 9}
            textAnchor="middle"
            fontSize="10"
            fill="#8995a6"
          >
            {point.date}
          </text>
        ) : null,
      )}
    </svg>
  )
}

function DonutChartSvg({ data }: { data: SummaryItem[] }) {
  const total = data.reduce((sum, item) => sum + Math.max(0, item.value), 0)
  const radius = 62
  const circumference = 2 * Math.PI * radius
  let offset = 0

  if (total <= 0) {
    return <div className="chart-empty"><strong>No positive severity values available</strong></div>
  }

  return (
    <svg
      viewBox="0 0 220 220"
      width="100%"
      height="220"
      role="img"
      aria-label="Distribution of disruption severity"
    >
      <circle
        cx="110"
        cy="110"
        r={radius}
        fill="none"
        stroke="#edf1f6"
        strokeWidth="24"
      />

      {data.map((item, index) => {
        const value = Math.max(0, item.value)
        const segment = (value / total) * circumference
        const currentOffset = offset
        offset += segment

        if (value === 0) return null

        return (
          <circle
            key={item.name}
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={chartColors[index % chartColors.length]}
            strokeWidth="24"
            strokeDasharray={`${segment} ${circumference - segment}`}
            strokeDashoffset={-currentOffset}
            transform="rotate(-90 110 110)"
          >
            <title>{`${item.name}: ${value} (${((value / total) * 100).toFixed(1)}%)`}</title>
          </circle>
        )
      })}

      <text x="110" y="105" textAnchor="middle" fontSize="25" fontWeight="700" fill="#40516a">
        {total}
      </text>
      <text x="110" y="125" textAnchor="middle" fontSize="11" fill="#8995a6">
        TOTAL
      </text>
    </svg>
  )
}

function HorizontalBarChartSvg({ data }: { data: SummaryItem[] }) {
  const width = 640
  const rowHeight = 42
  const height = Math.max(100, data.length * rowHeight + 12)
  const labelWidth = 105
  const valueWidth = 36
  const barWidth = width - labelWidth - valueWidth - 24
  const maxValue = Math.max(1, ...data.map((item) => item.value))

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label="Transport mode distribution"
    >
      {data.map((item, index) => {
        const y = index * rowHeight + 10
        const barLength = Math.max(0, (item.value / maxValue) * barWidth)

        return (
          <g key={item.name}>
            <text
              x={labelWidth - 10}
              y={y + 15}
              textAnchor="end"
              fontSize="12"
              fill="#718096"
            >
              {item.name.length > 16 ? `${item.name.slice(0, 15)}…` : item.name}
            </text>

            <rect
              x={labelWidth}
              y={y}
              width={barWidth}
              height="18"
              rx="5"
              fill="#edf1f6"
            />

            <rect
              x={labelWidth}
              y={y}
              width={barLength}
              height="18"
              rx="5"
              fill="#20b8a5"
            >
              <title>{`${item.name}: ${item.value}`}</title>
            </rect>

            <text
              x={labelWidth + barWidth + 9}
              y={y + 14}
              fontSize="11"
              fill="#718096"
            >
              {item.value}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function OverviewChart({
  disruptionTrend,
  severityData,
  routeModeData,
  overviewLoading,
}: Props) {
  return (
    <>
      <section className="intelligence-grid">
        <div className="panel intelligence-panel">
          <div className="panel-heading">
            <div>
              <h2>Disruption activity</h2>
              <p>Recorded disruptions by creation date · latest 100 records</p>
            </div>
            <span className="chart-tag">SUPABASE DATA</span>
          </div>

          {overviewLoading ? (
            <div className="chart-empty">
              <strong>Loading disruption activity...</strong>
            </div>
          ) : disruptionTrend.length ? (
            <div className="chart-container">
              <AreaChartSvg data={disruptionTrend} />
            </div>
          ) : (
            <div className="chart-empty">
              <strong>No disruption trend available</strong>
              <span>Disruption records will appear here when they exist.</span>
            </div>
          )}
        </div>

        <div className="panel intelligence-panel">
          <div className="panel-heading">
            <div>
              <h2>Disruption severity</h2>
              <p>Distribution of recorded disruption levels</p>
            </div>
            <span className="chart-tag">LATEST 100</span>
          </div>

          {overviewLoading ? (
            <div className="chart-empty">
              <strong>Loading severity data...</strong>
            </div>
          ) : severityData.length ? (
            <>
              <div className="chart-container severity-chart">
                <DonutChartSvg data={severityData} />
              </div>
              <div className="chart-legend">
                {severityData.map((item, index) => (
                  <span key={item.name}>
                    <i style={{ background: chartColors[index % chartColors.length] }} />
                    {item.name}: <strong>{item.value}</strong>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="chart-empty">
              <strong>No severity data available</strong>
              <span>Severity distribution appears after disruptions are recorded.</span>
            </div>
          )}
        </div>
      </section>

      <section className="intelligence-grid">
        <div className="panel intelligence-panel">
          <div className="panel-heading">
            <div>
              <h2>Transport mode distribution</h2>
              <p>Actual routes grouped by transport mode</p>
            </div>
          </div>

          {overviewLoading ? (
            <div className="chart-empty">
              <strong>Loading route data...</strong>
            </div>
          ) : routeModeData.length ? (
            <div className="chart-container">
              <HorizontalBarChartSvg data={routeModeData} />
            </div>
          ) : (
            <div className="chart-empty">
              <strong>No route data available</strong>
              <span>Transport modes will appear when routes exist.</span>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
