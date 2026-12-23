import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHOService } from './ghosrvs';
import { tags } from '../model/ghomodel';

@Injectable({
  providedIn: 'root'
})
export class FileUploadController {

  private srv = inject(GHOService);


  async upload(
    employeeId: string,
    file: File,
    documentTypeId: string
  ): Promise<boolean> {

    try {

      const tv1: tags[] = [
        { T: 'dk1', V: employeeId },
        { T: 'dk2', V: '0' },
        { T: 'c1', V: documentTypeId },
        { T: 'c2', V: file.name },
        { T: 'c3', V: file.size.toString() },
        { T: 'c4', V: '' },
        { T: 'c10', V: '1' }
      ];


      const res1 = await firstValueFrom(
        this.srv.getdata('fileupload', tv1)
      );


      const row = res1.Data?.[0]?.[0];

      if (!row) {
        return false;
      }


      const uploadInfo = await firstValueFrom(
        this.srv.awsfileuploadinfo(
          row.FileID,
          row.FileType
        )
      );


      const uploaded = await this.srv.uploadFile(
        file,
        uploadInfo.Url
      );


      if (!uploaded) {
        return false;
      }


      const tv2: tags[] = [
        { T: 'dk1', V: employeeId },
        { T: 'dk2', V: documentTypeId },
        { T: 'c1', V: row.id },
        { T: 'c2', V: '2' },
        { T: 'c10', V: '4' }
      ];


      await firstValueFrom(
        this.srv.getdata('fileupload', tv2)
      );


      return true;

    }
    catch(error) {
      return false;

    }

  }

}
