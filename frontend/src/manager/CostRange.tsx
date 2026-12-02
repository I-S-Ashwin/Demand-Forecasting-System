const money = (v:number) => (v<0?"−$":"$")+Math.abs(v).toLocaleString("en-US",{maximumFractionDigits:0})

export default function CostRange({costs}) {
  const names=Object.keys(costs.cases)
  return <section className="costRange">
    <h3>What could it be worth?</h3>
    <p><b>These dollar figures are assumptions.</b> The sales data has no prices or costs. Each figure covers all 54 stores for one 14-day order cycle.</p>
    <div className="scroll"><table>
      <thead><tr><th>Our plan compared with</th>{names.map(n=><th key={n}>{n} cost case</th>)}</tr></thead>
      <tbody>
        {costs.savings.map(row=><tr key={row["Compared with"]}><td>{row["Compared with"]}</td>
          {names.map(n=><td key={n}>{money(row[n])}</td>)}</tr>)}
        <tr><td>Assumed cost of a missed sale</td>{names.map(n=><td key={n}>${costs.cases[n].missed.toFixed(2)}</td>)}</tr>
        <tr><td>Assumed cost of a leftover unit</td>{names.map(n=><td key={n}>${costs.cases[n].leftover.toFixed(2)}</td>)}</tr>
      </tbody>
    </table></div>
    <p>A minus sign means the simple rule would have been cheaper.</p>
  </section>
}
