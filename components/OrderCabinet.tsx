"use client";

import {useEffect, useState, type ReactNode} from "react";
import {getOrderView, money, scenarios, stages, scenarioFromOrder, verifyOrder, type Order, type DisplayItem, type ScenarioId} from "@/lib/order";

const apiMode = process.env.NEXT_PUBLIC_DATA_SOURCE === "api";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

function Icon({name, size = 18}: {name: "check" | "download" | "clock" | "chevron" | "document" | "arrow"; size?: number}) {
  const paths: Record<typeof name, ReactNode> = {
    check: <path d="m5 12 4 4L19 6"/>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    chevron: <path d="m9 10 3 3 3-3"/>,
    document: <><path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5"/></>,
    arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Supplier({item}: {item: DisplayItem}) {
  if (item.status === "pending") return <span className="pending-text"><Icon name="clock" size={15}/> Ожидает подбора</span>;
  if (item.status === "excluded") return <span className="muted">Не включена в предложение</span>;
  return <><span className="supplier-name">{item.supplierName}</span><span className="sku">{item.supplierSku}</span></>;
}
function PriceCell({item, total = false}: {item: DisplayItem; total?: boolean}) {
  const amount = total ? item.lineTotalKopecks : item.unitPriceKopecks;
  return <span className={amount === null ? "unknown" : total ? "amount" : ""}>{money(amount)}</span>;
}
function PositionTable({items}: {items: DisplayItem[]}) {
  return <>
    <div className="desktop-table">
      <table>
        <caption className="sr-only">Сравнение исходных позиций и предложенных товаров</caption>
        <colgroup><col className="col-index"/><col className="col-client"/><col className="col-supplier"/><col className="col-qty"/><col className="col-price"/><col className="col-total"/><col className="col-shipping"/></colgroup>
        <thead><tr><th scope="col">№</th><th scope="col">В заявке</th><th scope="col">Предложенный товар</th><th scope="col" className="numeric">Кол-во</th><th scope="col" className="numeric">Цена</th><th scope="col" className="numeric">Сумма</th><th scope="col">Отгрузка</th></tr></thead>
        <tbody>
          {items.map(item => <tr key={item.id} className={item.status === "pending" ? "pending-row" : item.status === "excluded" ? "excluded-row" : ""}>
            <td className="row-index">{String(item.id).padStart(2, "0")}</td>
            <th scope="row" className="client-name">{item.clientName}</th>
            <td><Supplier item={item}/></td>
            <td className="numeric nowrap">{item.quantity} {item.unit}</td>
            <td className="numeric"><PriceCell item={item}/></td>
            <td className="numeric"><PriceCell item={item} total/></td>
            <td className="shipping">{item.shippingEta || <span className="unknown">Не определена</span>}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <ul className="mobile-positions" aria-label="Товарные позиции">
      {items.map(item => <li key={item.id} className={item.status === "pending" ? "mobile-item pending-row" : "mobile-item"}>
        <div className="mobile-item-top"><span className="row-index">{String(item.id).padStart(2,"0")}</span><span className="field-label">В заявке</span><strong className="mobile-quantity">{item.quantity} {item.unit}</strong></div>
        <p className="mobile-client">{item.clientName}</p>
        <div className="mobile-supplier"><span className="field-label">Предложенный товар</span><Supplier item={item}/></div>
        <dl className="mobile-values">
          <div><dt>Цена за {item.unit}</dt><dd><PriceCell item={item}/></dd></div>
          <div><dt>Сумма</dt><dd><PriceCell item={item} total/></dd></div>
          <div className="mobile-shipping"><dt>Отгрузка</dt><dd>{item.shippingEta || "Не определена"}</dd></div>
        </dl>
      </li>)}
    </ul>
  </>;
}

type Filter = "all" | "matched" | "pending" | "excluded";

export default function OrderCabinet({initialOrder}: {initialOrder: Order}) {
  const [order, setOrder] = useState<Order | null>(apiMode ? null : initialOrder);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [scenario, setScenario] = useState<ScenarioId>(scenarioFromOrder(initialOrder));
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!apiMode) return;
    const controller = new AbortController();
    fetch(basePath + "/api/orders/" + encodeURIComponent(initialOrder.number), {signal: controller.signal, cache: "no-store"})
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load order");
        const data = await response.json() as Order;
        verifyOrder(data);
        if (!controller.signal.aborted) {setOrder(data); setScenario(scenarioFromOrder(data)); setLoadError(false);}
      })
      .catch(() => {if (!controller.signal.aborted) setLoadError(true);});
    return () => controller.abort();
  }, [retry, initialOrder.number]);

  function changeScenario(value: ScenarioId) {setScenario(value); setFilter("all");}

  if (!order) return <div className="shell">
    <header className="topbar"><div className="topbar-inner"><span className="wordmark">PLAZMA</span><span className="portal-label">Кабинет покупателя</span></div></header>
    <main className="loading-state" aria-live="polite">
      <h1>{loadError ? "Заявка не загрузилась" : "Загружаем заявку"}</h1>
      {loadError ? <><p>Проверьте соединение и попробуйте снова.</p><button className="button primary" onClick={() => {setLoadError(false);setRetry(n => n+1);}}>Повторить</button></> : <p>Получаем данные из учётной системы.</p>}
    </main>
  </div>;

  const view = getOrderView(order, scenario);
  const visible = filter === "all" ? view.items : view.items.filter(item => item.status === filter);
  const filters: {id: Filter; label: string; count: number}[] = [
    {id: "all", label: "Все", count: view.totalCount},
    {id: "matched", label: "Подобраны", count: view.matchedCount},
    {id: "pending", label: "Ожидают", count: view.pendingCount},
    ...(view.excludedCount ? [{id: "excluded" as const, label: "Исключены", count: view.excludedCount}] : []),
  ];
  const paymentText = view.payment === "paid" ? "Оплачено" : view.payment === "not-issued" ? "Счёт не выставлен" : "Не оплачено";
  const invoiceHref = apiMode
    ? basePath + "/api/orders/" + encodeURIComponent(order.number) + "/invoice"
    : basePath + "/materials/" + encodeURIComponent(order.invoice.filename);
  const overviewText = view.pendingCount
    ? view.matchedCount
      ? view.pendingCount + " позиция пока не оценена и не входит в итог. Сумма может измениться."
      : "Цены и сумма появятся после подбора товаров."
    : "В предложение включены 9 позиций. Одна позиция исключена в демонстрационном сценарии.";

  return <div className="shell">
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-group"><span className="wordmark">PLAZMA<span>.</span></span><span className="portal-label">Кабинет покупателя</span></div>
        <div className="demo-controls">
          <label htmlFor="scenario">Демо-сценарий</label>
          <div className="select-wrap"><select id="scenario" value={scenario} onChange={event => changeScenario(event.target.value as ScenarioId)}>
            {scenarios.map(option => <option value={option.id} key={option.id}>{option.label}</option>)}
          </select><Icon name="chevron" size={16}/></div>
        </div>
      </div>
    </header>
    <main className="main">
      <div className="request-heading">
        <div><h1>Заявка № {order.number}</h1></div>
        <div className="request-company"><span className="field-label">Покупатель</span><span>{order.payer.name}</span></div>
      </div>
      <div className="layout">
        <section className="status-panel panel" aria-labelledby="process-title">
          <div className="section-title"><h2 id="process-title">Ход заявки</h2><span className="processing-tag"><span className="status-dot"/>{view.title}</span></div>
          <ol className="stepper" aria-label="Этапы обработки заявки">
            {stages.map((stage, index) => {
              const complete = index < view.stage || view.stage === 3 && index === 3;
              const active = index === view.stage;
              return <li key={stage} className={"step " + (complete ? "complete " : "") + (active ? "current" : "")} aria-current={active ? "step" : undefined}>
                <span className="step-marker">{complete ? <Icon name="check" size={17}/> : index + 1}</span><span className="step-label">{stage}</span>
                <span className="step-note">{complete ? "Завершён" : active ? "Сейчас" : "Далее"}</span>
              </li>;
            })}
          </ol>
          <div className="status-body" aria-live="polite">
            <div className="status-copy"><p>{view.description}</p></div>
            <div className="progress-info">
              <div className="progress-label"><span>Подобрано</span><strong>{view.matchedCount} из {view.totalCount}</strong></div>
              <progress max={view.totalCount} value={view.matchedCount} aria-label="Количество подобранных позиций"/>
              {view.excludedCount > 0 && <span className="field-label">{view.excludedCount} позиция исключена</span>}
            </div>
          </div>
          <div className="next-action"><Icon name="arrow" size={17}/><div><strong>Что дальше</strong><p>{view.next}</p></div></div>
        </section>

        <section className="positions-panel panel" aria-labelledby="positions-title">
          <div className="positions-head">
            <div><h2 id="positions-title">Товарные позиции <span className="title-count">{view.totalCount}</span></h2><p>Сопоставление вашей заявки с предложением поставщика</p></div>
            <div className="filters" aria-label="Фильтр позиций">
              {filters.map(option => <button key={option.id} type="button" className={filter === option.id ? "filter active" : "filter"} aria-pressed={filter === option.id} onClick={() => setFilter(option.id)}>{option.label}<span>{option.count}</span></button>)}
            </div>
          </div>
          {visible.length ? <PositionTable items={visible}/> : <div className="empty-state">В этом разделе пока нет позиций.</div>}
          <div className="table-foot"><span>Показано {visible.length} из {view.totalCount}</span><span>{view.matchedCount ? <>Итого по предложенным товарам <strong>{money(view.totalKopecks)}</strong></> : "Итог пока не определён"}</span></div>
        </section>

        <aside className="order-sidebar" aria-label="Стоимость, счёт и реквизиты">
          <section className="summary panel">
            <h2>Стоимость заявки</h2>
            <div className="total-label">{view.pendingCount ? "Предварительный итог" : "Итого по предложению"}</div>
            <div className="total-amount" aria-live="polite">{view.matchedCount ? money(view.totalKopecks) : "—"}</div>
            <p className="total-count">{view.matchedCount} из {view.totalCount} позиций оценены</p>
            <div className={"sum-note " + (view.pendingCount ? "notice-pending" : "")}>{overviewText}</div>
            <div className="payment-row"><span>Оплата</span><span className={"payment-tag " + (view.payment === "paid" ? "is-paid" : "")}><span className="status-dot"/>{paymentText}</span></div>
            {view.action === "confirm" && <button className="button primary" onClick={() => changeScenario("confirmed")}>Согласовать предложение <Icon name="arrow" size={17}/></button>}
            <div className="invoice-info"><Icon name="document" size={20}/><div><strong>{view.invoiceAvailable ? "Счёт " + order.invoice.number : "Счёт ещё не сформирован"}</strong>{view.invoiceAvailable && <span>PDF · учебный документ</span>}</div></div>
            {view.invoiceAvailable
              ? <a className={"button " + (view.action === "confirm" ? "secondary" : "primary")} href={invoiceHref} download={order.invoice.filename}><Icon name="download" size={19}/> Скачать счёт</a>
              : <button className="button secondary" disabled><Icon name="download" size={19}/> Счёт пока недоступен</button>}
            <p className="training-note">Документ не предназначен для реальных платежей.</p>
          </section>
          <section className="payer panel">
            <div className="section-title"><h2>Реквизиты плательщика</h2></div>
            <strong className="payer-name">{order.payer.name}</strong>
            <dl className="payer-data">
              <div><dt>ИНН</dt><dd>{order.payer.inn}</dd></div>
              <div><dt>КПП</dt><dd>{order.payer.kpp}</dd></div>
              <div><dt>Адрес</dt><dd>{order.payer.address}</dd></div>
              <div><dt>Эл. почта</dt><dd>{order.payer.email}</dd></div>
            </dl>
            <p className="training-note">Все реквизиты вымышлены.</p>
          </section>
        </aside>
      </div>
      <footer className="page-footer"><span>PLAZMA · Учебный прототип</span><span>Заявка № {order.number}</span></footer>
    </main>
  </div>;
}
