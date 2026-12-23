import { Component } from '@angular/core';

@Component({
  selector: 'revenue-overview',
  standalone: true,
  templateUrl: './revenue-overview.html',
  styleUrl: './revenue-overview.css'
})
export class RevenueOverviewComponent {

  totalCollections = 435230;

  revenue = {
    opd: 215430,
    ipd: 145600,
    pharmacy: 52180,
    labRadiology: 22020
  };

  growth = 15;

}