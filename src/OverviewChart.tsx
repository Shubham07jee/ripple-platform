
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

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
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={disruptionTrend}>
                  <defs>
                    <linearGradient id="disruptionFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f8cff" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f8cff" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#4f8cff"
                    strokeWidth={2.5}
                    fill="url(#disruptionFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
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
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={severityData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={4}
                    >
                      {severityData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={chartColors[index % chartColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height={230}>
                <BarChart
                  data={routeModeData}
                  layout="vertical"
                  margin={{ left: 12, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={95}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="value"
                    fill="#20b8a5"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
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
