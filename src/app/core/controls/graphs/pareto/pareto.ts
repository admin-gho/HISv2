import {
  Component,
  OnChanges,
  SimpleChanges,
  input
} from '@angular/core';

import {
    ApexAxisChartSeries,
    ApexChart,
    ApexXAxis,
    ApexYAxis,
    ApexStroke,
    ApexDataLabels,
    ApexTooltip,
    ApexPlotOptions,
    ApexMarkers,
    ApexLegend,
    ApexGrid,
    NgApexchartsModule
} from 'ng-apexcharts';

@Component({
    selector: 'chart-pareto',
    standalone: true,
    imports: [NgApexchartsModule],

    template: `
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-titles">
          <h3 class="chart-title">{{ title() }}</h3>
          @if (subtitle()) { <p class="chart-subtitle">{{ subtitle() }}</p> }
        </div>
        <div class="chart-key">
          <span><i class="k-bar"></i>{{ xtitle() }}</span>
          <span><i class="k-line"></i>Cumulative %</span>
        </div>
      </header>
      @if (ds() && ds().length) {
        <apx-chart [series]="series" [chart]="chart" [xaxis]="xaxis" [yaxis]="yaxis" [stroke]="stroke" [dataLabels]="dataLabels"
          [plotOptions]="plotOptions" [markers]="markers" [tooltip]="tooltip" [colors]="colors" [grid]="grid" [legend]="legend" />
      } @else {
        <div class="chart-empty">No data for this period</div>
      }
    </section>
  `,

    styleUrl: '../chart.scss'
})
export class ChartPareto implements OnChanges {

    readonly ds = input<any[]>([]);
     readonly title = input('');
    readonly xtitle = input('Amount');
    readonly subtitle = input('');

    series: ApexAxisChartSeries = [];


    colors: string[] = ['#2e90fa', '#f79009'];
    legend: ApexLegend = { show: false };
    grid: ApexGrid = { borderColor: '#f2f4f7', strokeDashArray: 4 };
    chart: ApexChart = {
        type: 'line',
        height: 400,
        fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
        foreColor: '#667085',
        toolbar: {
            show: false
        }
    };


    xaxis: ApexXAxis = {
        categories: [],
        labels: {
            rotate: -45,
            trim: true,
            style: {
                fontSize: '11px'
            }
        }
    };


    yaxis: ApexYAxis[] = [
        {
            title: {
                text: 'Amount'
            },
            labels: {
                formatter: (value: number) =>
                    value.toLocaleString()
            }
        },

        {
            opposite: true,

            min: 0,
            max: 100,

            title: {
                text: 'Cumulative %'
            },

            labels: {
                formatter: (value: number) =>
                    `${value.toFixed(0)}%`
            }
        }
    ];


    stroke: ApexStroke = {
        width: [0, 3],
        curve: 'smooth'
    };


    markers: ApexMarkers = {
        size: 4,
        strokeColors: '#fff',
        strokeWidth: 2
    };


    plotOptions: ApexPlotOptions = {
        bar: {
            columnWidth: '55%',
            borderRadius: 4
        }
    };


    dataLabels: ApexDataLabels = {
        enabled: true,

        enabledOnSeries: [1],

        formatter: (value: number) =>
            `${value.toFixed(0)}%`,

        style: {
            fontSize: '10px'
        },
        background: { enabled: true, foreColor: '#b54708', borderColor: '#fedf89', borderRadius: 4 }
    };


    tooltip: ApexTooltip = {
        shared: true,
        intersect: false,

        y: {
            formatter: (
                value: number,
                options?: any
            ) => {

                if (
                    options?.seriesIndex === 1
                ) {
                    return `${value.toFixed(2)}%`;
                }

                return value.toLocaleString();
            }
        }
    };


    ngOnChanges(
        changes: SimpleChanges
    ): void {

        if (changes['ds']) {
            this.loadChart();
        }
    }


    loadChart(): void {

        const ds = this.ds();
        if (!ds?.length) {
            this.series = [];
            return;
        }

        const sorted = [...ds]
            .sort(
                (a, b) =>
                    Number(b.value) -
                    Number(a.value)
            );


        const total =
            sorted.reduce(
                (sum, item) =>
                    sum + Number(item.value || 0),
                0
            );


        let runningTotal = 0;


        const cumulative =
            sorted.map(item => {

                runningTotal +=
                    Number(item.value || 0);

                return Number(
                    (
                        runningTotal /
                        total *
                        100
                    ).toFixed(2)
                );

            });


        this.xaxis = {
            categories:
                sorted.map(
                    x => x.label
                ),

            labels: {
                rotate: -45,
                trim: true,

                style: {
                    fontSize: '11px'
                }
            }
        };


        this.series = [

            {
                name: 'Amount',
                type: 'column',

                data:
                    sorted.map(
                        x => Number(x.value)
                    )
            },

            {
                name: 'Cumulative %',
                type: 'line',
                data: cumulative
            }

        ];
    }
}