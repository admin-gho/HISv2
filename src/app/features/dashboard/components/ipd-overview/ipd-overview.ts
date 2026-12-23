import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';

import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexGrid,
  ApexPlotOptions,
  ApexXAxis,
  ApexYAxis
} from 'ng-apexcharts';

@Component({
  selector: 'ipd-overview',
  standalone: true,
  imports: [
    CommonModule,
    NgApexchartsModule
  ],
  templateUrl: './ipd-overview.html',
  styleUrl: './ipd-overview.css'
})
export class IpdOverview {

  series: ApexAxisChartSeries = [
    {
      name: 'Beds',
      data: [32, 12, 6, 3]
    }
  ];

  chart: ApexChart = {
    type: 'bar',
    height: 155,
    toolbar: {
      show: false
    }
  };

  plotOptions: ApexPlotOptions = {
    bar: {
      horizontal: true,
      borderRadius: 0,
      barHeight: '28%',
      distributed: false
    }
  };

  dataLabels: ApexDataLabels = {
    enabled: false
  };

  xaxis: ApexXAxis = {
    categories: [
      'General Ward',
      'Private Room',
      'ICU',
      'NICU'
    ],
    min: 0,
    max: 50,
    tickAmount: 5,
    labels: {
      show: false
    },
    axisBorder: {
      show: false
    },
    axisTicks: {
      show: false
    }
  };

  yaxis: ApexYAxis = {
    labels: {
      style: {
        fontSize: '9px'
      }
    }
  };

  grid: ApexGrid = {
    show: false,
    padding: {
      left: 0,
      right: 15,
      top: -10,
      bottom: -10
    }
  };
}