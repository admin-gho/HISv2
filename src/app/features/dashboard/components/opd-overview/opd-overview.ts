import { Component, OnChanges, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  NgApexchartsModule
} from 'ng-apexcharts';

import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexFill,
  ApexGrid,
  ApexStroke,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis
} from 'ng-apexcharts';

@Component({
  selector: 'opd-overview',
  standalone: true,
  imports: [
    CommonModule,
    NgApexchartsModule
  ],
  templateUrl: './opd-overview.html',
  styleUrl: './opd-overview.css'
})
export class OpdOverview implements OnChanges {
  readonly ds = input<any[]>([]);
  readonly handle = input<number>(0);

  series: ApexAxisChartSeries = [];
  xaxisCategories: string[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['handle']) {
      if (changes['handle'].currentValue != undefined && changes['handle'].currentValue !== null) {
        if (changes['handle'].currentValue != changes['handle'].previousValue) {
          this.populateChart()
        }
      }
    }
  }

  populateChart() {
    this.xaxisCategories = [];
    const counts: number[] = [];
    for (let i = 0; i < this.ds().length; i++) {
      const ds = this.ds();
      counts.push(ds[i]["cnt"]);
      this.xaxisCategories.push(ds[i]["hrs"]);
    }


    this.series = [
      {
        name: 'Appointments',
        data: counts
      }
    ];

    this.xaxis = {
      ...this.xaxis,
      categories: this.xaxisCategories
    };
  }

  chart: ApexChart = {
    type: 'area',
    height: 145,
    toolbar: {
      show: false
    },
    zoom: {
      enabled: false
    }
  };

  stroke: ApexStroke = {
    curve: 'smooth',
    width: 1
  };

  fill: ApexFill = {
    type: 'gradient',
    gradient: {
      opacityFrom: 0.35,
      opacityTo: 0.05
    }
  };

  dataLabels: ApexDataLabels = {
    enabled: false
  };

  xaxis: ApexXAxis = {
    categories: this.xaxisCategories,//['9 am', '11 am', '1 pm', '3 pm', '5 pm'],
    labels: {
      style: {
        fontSize: '9px'
      }
    },
    axisBorder: {
      show: false
    },
    axisTicks: {
      show: false
    }
  };

  yaxis: ApexYAxis = {
    min: 0,
    max: 100,
    tickAmount: 4,
    labels: {
      style: {
        fontSize: '9px'
      }
    }
  };

  grid: ApexGrid = {
    borderColor: '#eeeeee',
    strokeDashArray: 0,
    padding: {
      left: 0,
      right: 5,
      top: -8,
      bottom: -5
    }
  };

  tooltip: ApexTooltip = {
    shared: true
  };
}