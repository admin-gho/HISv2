import { Component, OnChanges, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';

import {
    ApexAxisChartSeries,
    ApexChart,
    ApexDataLabels,
    ApexGrid,
    ApexPlotOptions,
    ApexTooltip,
    ApexXAxis,
    ApexYAxis
} from 'ng-apexcharts';

@Component({
    selector: 'appointments-by-department',
    standalone: true,
    imports: [
        CommonModule,
        NgApexchartsModule
    ],
    templateUrl: './appointment-by-department.html',
    styleUrl: './appointment-by-department.css'
})
export class AppointmentsByDepartment implements OnChanges {

    readonly appointmentByDepartments = input<any[]>([]);

    ngOnChanges(changes: SimpleChanges) {

        if (changes['appointmentByDepartments']) {

            // Get department names
            const departments = this.appointmentByDepartments().map(
                item => item.departmentName
            );

            // Get appointment counts
            const appointmentCounts = this.appointmentByDepartments().map(
                item => item.AppointmentsCount
            );

            // Update chart categories
            this.xaxis = {
                ...this.xaxis,
                categories: departments
            };

            // Update chart data
            this.series = [
                {
                    name: 'Appointments',
                    data: appointmentCounts
                }
            ];
        }
    }

    series: ApexAxisChartSeries = [
        {
            name: 'Appointments',
            data: []
        }
    ];

    chart: ApexChart = {
        type: 'bar',
        height: 220,
        toolbar: {
            show: false
        },
        zoom: {
            enabled: false
        }
    };

    plotOptions: ApexPlotOptions = {
        bar: {
            horizontal: true,
            barHeight: '58%',
            borderRadius: 4,
            borderRadiusApplication: 'end'
        }
    };

    dataLabels: ApexDataLabels = {
        enabled: false
    };

    xaxis: ApexXAxis = {
        categories: [],

        min: 0,
        max: 40,
        tickAmount: 4,

        labels: {
            style: {
                fontSize: '11px',
                colors: '#555'
            },

            formatter: (value: string) => {
                return value;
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
        labels: {
            style: {
                fontSize: '11px',
                colors: '#444'
            },
            maxWidth: 100
        }
    };

    grid: ApexGrid = {
        show: true,
        borderColor: '#e5e7eb',
        strokeDashArray: 3,

        xaxis: {
            lines: {
                show: true
            }
        },

        yaxis: {
            lines: {
                show: false
            }
        },

        padding: {
            left: 5,
            right: 10,
            top: -5,
            bottom: -5
        }
    };

    tooltip: ApexTooltip = {
        enabled: true,

        theme: 'light',

        y: {
            formatter: (value: number) => {
                return `${value}`;
            },

            title: {
                formatter: () => 'Appointments'
            }
        }
    };
}