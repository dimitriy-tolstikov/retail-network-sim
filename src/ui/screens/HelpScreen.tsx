import { Typography } from 'antd'
import {
  DAILY_WAREHOUSE_STORAGE_CENTS,
  WAREHOUSE_CAPACITY_UNITS,
  WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER,
} from '@/domain/economy'
import { formatMoney } from '@/domain/money'

export function HelpScreen() {
  const stallCapacity = WAREHOUSE_CAPACITY_UNITS.stall
  const stallStorage = formatMoney(DAILY_WAREHOUSE_STORAGE_CENTS.stall)
  const overFee = formatMoney(
    DAILY_WAREHOUSE_STORAGE_CENTS.stall * WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER,
  )

  return (
    <div className="help-screen">
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Как устроен симулятор
      </Typography.Title>
      <Typography.Paragraph>
        Это операционный симулятор розницы: вы планируете закупки и автоматику, деньги и остатки
        меняются только через операции. Ручных продаж нет — спрос отрабатывается при симуляции дня.
      </Typography.Paragraph>

      <Typography.Title level={5}>Цикл дня</Typography.Title>
      <Typography.Paragraph>
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          <li>Прибывают ожидающие поставки (деньги за заказ списаны раньше).</li>
          <li>Списывается просроченный скоропорт.</li>
          <li>
            Продажи по спросу (не больше остатка), партии списываются по FIFO (сначала ближайший
            срок).
          </li>
          <li>Аренда точки и плата за склад.</li>
          <li>Автозаказы на следующий день (если включены правила и хватает кассы).</li>
        </ol>
      </Typography.Paragraph>

      <Typography.Title level={5}>Склад и хранение</Typography.Title>
      <Typography.Paragraph>
        У каждой точки один склад с лимитом мест в штуках (ларёк — {stallCapacity} шт., магазин и
        сеть — больше). Каждый симулированный день взимается фиксированная плата за склад:{' '}
        {stallStorage} на ларьке за точку. Если суммарный остаток на складе превышает ёмкость, плата
        увеличивается в {WAREHOUSE_STORAGE_OVER_CAPACITY_MULTIPLIER} раза (на ларьке до {overFee} в
        день). Заказ при переполнении не блокируется — растёт стоимость хранения.
      </Typography.Paragraph>

      <Typography.Title level={5}>Срок годности</Typography.Title>
      <Typography.Paragraph>
        У части товаров в каталоге задан срок годности в днях симуляции. При поставке партии
        получают дату списания; когда день симуляции достигает этой даты, остаток партии убирается с
        операцией «Списание» (выручки нет, деньги за закупку не возвращаются). Вода и другие позиции
        без срока не портятся. Не перезаказывайте скоропорт сверх оборота — смотрите остатки и
        отчёты.
      </Typography.Paragraph>

      <Typography.Title level={5}>Спрос, цена и налоги</Typography.Title>
      <Typography.Paragraph>
        Дневной спрос по SKU считает база × множитель адаптации × поправка на цену (наш ценник
        против среднего по рынку) × поправка локации (конкуренты и карта города) × бонус
        дополнительных касс. Налог с продажи удерживается из выручки, пошлина входит в стоимость
        закупки. Инфляция постепенно поднимает закупку, ценник и рыночный ориентир. Ставки и
        параметры адаптации видны на экране «Адаптация».
      </Typography.Paragraph>

      <Typography.Title level={5}>Автоматика и касса</Typography.Title>
      <Typography.Paragraph>
        Правила автозаказа срабатывают в конце дня. Если кассы не хватает, заказ не создаётся, но в
        истории остаётся запись автоматизации с причиной — неудача не теряется молча. Превью правила
        показывает план до запуска. Дневной бюджет закупок ограничивает сумму автозаказов за день, а
        ABC-классы (после покупки модуля) задают разные правила покрытия для A/B/C товаров.
      </Typography.Paragraph>

      <Typography.Title level={5}>Сохранение</Typography.Title>
      <Typography.Paragraph style={{ marginBottom: 0 }}>
        Состояние в браузере (localStorage) и JSON в настройках (шестерёнка). Сброс адаптации спроса
        — кнопка «Адаптация» в шапке.
      </Typography.Paragraph>
    </div>
  )
}
