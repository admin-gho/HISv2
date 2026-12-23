import {
  Component,
  OnChanges,
  SimpleChanges,
  ViewChild,
  input
} from '@angular/core';

import {
    ApexAxisChartSeries,
    ApexChart,
    ApexDataLabels,
    ApexGrid,
    ApexPlotOptions,
    ApexTooltip,
    ApexXAxis,
    ApexLegend,
    ChartComponent,
    NgApexchartsModule
} from 'ng-apexcharts';

@Component({
    selector: 'chart-barh',
    standalone: true,
    imports: [
        NgApexchartsModule
    ],

    template: `
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-titles">
          <h3 class="chart-title">{{ title() }}</h3>
          @if (subtitle()) { <p class="chart-subtitle">{{ subtitle() }}</p> }
        </div>
        <div class="chart-total">
          <span>Total</span>
          <strong>{{ total.toLocaleString('en-IN') }}</strong>
        </div>
      </header>
      @if (ds() && ds().length) {
        <apx-chart #chart [series]="series" [chart]="chartOptions" [xaxis]="xaxis" [plotOptions]="plotOptions"
          [dataLabels]="dataLabels" [grid]="grid" [tooltip]="tooltip" [colors]="colors" [legend]="legend" />
      } @else {
        <div class="chart-empty">No data for this period</div>
      }
    </section>
  `,
    styleUrl: '../chart.scss'
})
export class GraphBarH implements OnChanges {

    @ViewChild('chart')
    chart!: ChartComponent;
    readonly ds = input<any[]>([]);
    readonly title = input('');
    readonly xtitle = input('Count');
    readonly subtitle = input('Invoice distribution by service');
    total = 0;
    series: ApexAxisChartSeries = [
        {
            name: this.xtitle(),
            data: []
        }
    ];
    colors: string[] = ['#2e90fa'];
    legend: ApexLegend = { show: false };
    chartOptions: ApexChart = {
        type: 'bar',
        height: 400,
        fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
        foreColor: '#667085',

        toolbar: {
            show: false
        },

        animations: {
            enabled: true
        }
    };
    xaxis: ApexXAxis = {
        categories: [],

        labels: {
            style: {
                fontSize: '12px'
            }
        }
    };
    plotOptions: ApexPlotOptions = {

        bar: {
            horizontal: true,
            borderRadius: 5,
            barHeight: '60%',
            distributed: true
        }

    };
    dataLabels: ApexDataLabels = {
        enabled: true,
        formatter: (value: number) => {
            return value.toString();
        },
        style: {
            fontSize: '12px',
            fontWeight: '600',
            colors: ['#fff']
        }
    };

    grid: ApexGrid = {
        borderColor: '#f2f4f7',
        strokeDashArray: 4
    };
    tooltip: ApexTooltip = {
        enabled: true,
        y: {
            formatter: (value: number) => {
                return `${value}`;
            }
        }
    };
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['ds']) {
            this.loadChart();
        }
    }
    loadChart(): void {
        const ds = this.ds();
        if (!ds || ds.length === 0) {
            this.series = [{ name: this.xtitle(), data: [] }];
            this.xaxis = { categories: [] };
            this.total = 0;
            return;
        }
        const labels = ds.map(x => x.label);
        const values = ds.map(x => Number(x.value ?? 0));
        this.total = values.reduce((sum, value) => sum + value, 0);

        this.xaxis = {
            categories: labels, labels: { style: { fontSize: '12px' } }
        };
        this.series = [{ name: this.xtitle(), data: values }];
        // height follows the number of bars so labels never squash
        this.chartOptions = { ...this.chartOptions, height: Math.max(200, labels.length * 38 + 60) };
    }
}