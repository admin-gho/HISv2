import { Component, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';

import {
    ApexChart,
    ApexDataLabels,
    ApexLegend,
    ApexPlotOptions,
    ApexResponsive,
    ApexTooltip
} from 'ng-apexcharts';

@Component({
    selector: 'homecare-overview',
    standalone: true,
    imports: [
        CommonModule,
        NgApexchartsModule
    ],
    templateUrl: './home-care-overview.html',
    styleUrl: './home-care-overview.css'
})
export class HomecareOverview {
    readonly ds = input<[]>([]);
    readonly handle = input<number>(0);
    series: number[] = [
        13, 2, 6, 3
    ];


    labels: string[] = [
        'Medicine Delivery',
        'Nursing Service',
        'Lab Sample Collection',
        'General Physician'
    ];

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
        this.labels = [];
        const counts: number[] = [];
        for (let i = 0; i < this.ds().length; i++) {
            const ds = this.ds();
            counts.push(ds[i]["cnt"]);
            this.labels.push(ds[i]["typ"]);
        }
        this.series = counts;
    }




    chart: ApexChart = {
        type: 'donut',
        toolbar: {
            show: false
        }
    };

    plotOptions: ApexPlotOptions = {
        pie: {
            donut: {
                size: '78%',
                labels: {
                    show: true,

                    name: {
                        show: false
                    },

                    value: {
                        show: false
                    },

                    total: {
                        show: true,
                        label: 'Total Scheduled',
                        fontSize: '9px',
                        fontWeight: 500
                    }
                }
            }
        }
    };

    dataLabels: ApexDataLabels = {
        enabled: false
    };

    legend: ApexLegend = {
        show: true
    };

    tooltip: ApexTooltip = {
        enabled: true
    };

    responsive: ApexResponsive[] = [
        {
            breakpoint: 500,
            options: {

            }
        }
    ];
}