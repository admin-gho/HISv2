import { ChangeDetectorRef, Component, inject, input, OnInit } from '@angular/core';
import { ghoresult, tags } from '../../model/ghomodel';
import { Router } from '@angular/router';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { CommonModule } from '@angular/common';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { ActivatedRoute } from '@angular/router';
import { GHODataTable } from "../../core/controls/table/table";
import { GhoIcon } from '../../core/controls/ui/icon';
@Component({
  standalone: true,
  selector: 'product',
  imports: [GhoIcon, CommonModule, GHODataWindow, GHODataTable],
  templateUrl: `product.html`,
})
export class Products implements OnInit {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) { }
  idx: number = 0;
  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  isEdit:boolean
  res: ghoresult = new ghoresult();
  productid:string="0";
  tag:string ="product";
  productsave(e:any)
  {
    //onSaveSuccess
  }
  
  async productclicked(k: string) {
    this.productid = k;
    this.idx = 1;    
    this.isEdit=true;
    this.cdr.detectChanges();
  }


  openedit(t: string, ti: string, k: any): void {
    this.isEdit=true
  }

  ngOnInit() {
   //    this.isEdit = false;
  }
}