package io.github.rpmods.beat.player;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.List;

/** Grants read access only to a fully downloaded, verified APK; no arbitrary file paths. */
public final class UpdateProvider extends ContentProvider {
    private static final String MIME="application/vnd.android.package-archive";
    @Override public boolean onCreate(){return true;}
    private File file(Uri uri)throws FileNotFoundException{
        List<String> parts=uri.getPathSegments();
        if(!"content".equals(uri.getScheme())||!(getContext().getPackageName()+".updates").equals(uri.getAuthority())
            ||parts.size()!=1||!Updates.APK.matcher(parts.get(0)).matches()
            ||uri.getQuery()!=null||uri.getFragment()!=null)
            throw new FileNotFoundException("Invalid update URI");
        File dir=ApkUpdate.folder(getContext()),apk=new File(dir,parts.get(0));
        try{
            if(!apk.getCanonicalFile().getParentFile().equals(dir.getCanonicalFile())||!apk.isFile())
                throw new FileNotFoundException("Update not found");
        }catch(IOException ex){throw new FileNotFoundException("Update not found");}
        return apk;
    }
    @Override public String getType(Uri uri){return MIME;}
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort){
        try{
            File apk=file(uri);
            String[] columns=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
            MatrixCursor cursor=new MatrixCursor(columns);
            Object[] values=new Object[columns.length];
            for(int i=0;i<columns.length;i++){
                if(OpenableColumns.DISPLAY_NAME.equals(columns[i]))values[i]=apk.getName();
                else if(OpenableColumns.SIZE.equals(columns[i]))values[i]=apk.length();
            }
            cursor.addRow(values);return cursor;
        }catch(FileNotFoundException e){return null;}
    }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
        if(!"r".equals(mode))throw new FileNotFoundException("Read only");
        return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    @Override public int update(Uri uri,ContentValues values,String selection,String[] args){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String selection,String[] args){throw new UnsupportedOperationException();}
}
