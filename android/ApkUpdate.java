package io.github.rpmods.beat.player;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.HashSet;

final class ApkUpdate {
    static final String DIRECTORY="verified-updates";
    static File folder(Context context){return new File(context.getCacheDir(),DIRECTORY);}
    static long version(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
    private static Signature[] signers(PackageInfo info){
        if(Build.VERSION.SDK_INT>=28)return info.signingInfo==null?null:info.signingInfo.getApkContentsSigners();
        return info.signatures;
    }
    static boolean sameSigners(Signature[] original,Signature[] next){
        return original!=null&&next!=null&&original.length>0&&original.length==next.length
            &&new HashSet<>(Arrays.asList(original)).equals(new HashSet<>(Arrays.asList(next)));
    }
    static boolean validIdentity(String installedPackage,long installedVersion,String candidatePackage,long candidateVersion,int expected){
        return installedPackage.equals(candidatePackage)&&candidateVersion==expected&&candidateVersion>installedVersion;
    }
    static void verify(Context context,File apk,int expected)throws IOException{
        PackageManager pm=context.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        try{
            PackageInfo installed=pm.getPackageInfo(context.getPackageName(),flags);
            PackageInfo candidate=pm.getPackageArchiveInfo(apk.getAbsolutePath(),flags);
            if(candidate==null||!validIdentity(context.getPackageName(),version(installed),candidate.packageName,version(candidate),expected))
                throw new IOException("La APK no corresponde a una versión más reciente de RPmods Beat.");
            if(!sameSigners(signers(installed),signers(candidate)))
                throw new IOException("La firma no coincide con tu instalación. No se instalará esta APK.");
        }catch(PackageManager.NameNotFoundException|RuntimeException e){throw new IOException("No se pudo comprobar la APK.",e);}
    }
}
