package io.github.rpmods.beat.player;

import java.io.*;
import java.net.URL;
import java.security.*;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class Updates {
    private static final String ROOT = "https://github.com/RPmods/RPmodsBeat/releases/";
    private static final String API = "https://api.github.com/repos/RPmods/RPmodsBeat/releases?per_page=20";
    static final Pattern APK = Pattern.compile("RPmodsBeat-Android-([1-9][0-9]{0,8})\\.apk");
    private static final Pattern SHA256 = Pattern.compile("[0-9a-fA-F]{64}");
    static final long MAX_APK = 512L * 1024 * 1024;
    final int code;
    final String page, name, download, digest, checksum;
    final long size;
    interface Progress { void update(long bytes, long total); }
    static final class InvalidDownload extends IOException {
        InvalidDownload(String message){super(message);}
    }
    private Updates(int code, String tag, String name, long size, String digest, boolean checksum) {
        this.code = code;
        this.page = ROOT + "tag/" + tag;
        this.name = name;
        this.download = ROOT + "download/" + tag + "/" + name;
        this.size = size;
        this.digest = digest;
        this.checksum = checksum ? download + ".sha256" : null;
    }
    static Updates latest(JSONArray releases) throws JSONException {
        Updates best = null;
        for (int i = 0; i < releases.length(); i++) {
            JSONObject release = releases.getJSONObject(i);
            if (release.optBoolean("draft") || release.optBoolean("prerelease")) continue;
            String tag = release.optString("tag_name");
            if (!tag.matches("[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}")) continue;
            JSONArray assets = release.getJSONArray("assets");
            for (int j = 0; j < assets.length(); j++) {
                JSONObject asset = assets.getJSONObject(j);
                String name=asset.optString("name");
                Matcher m = APK.matcher(name);
                long size=asset.optLong("size");
                if (!m.matches() || !"uploaded".equals(asset.optString("state")) || size <= 0 || size > MAX_APK) continue;
                String digest=asset.isNull("digest")?"":asset.optString("digest","");
                if (!digest.isEmpty() && (!digest.startsWith("sha256:") || !SHA256.matcher(digest.substring(7)).matches())) continue;
                boolean checksum=false;
                for(int k=0;k<assets.length();k++){
                    JSONObject side=assets.getJSONObject(k);
                    if((name+".sha256").equals(side.optString("name"))&&"uploaded".equals(side.optString("state"))
                        &&side.optLong("size")>0&&side.optLong("size")<=4096)checksum=true;
                }
                if(digest.isEmpty()&&!checksum)continue;
                int code = Integer.parseInt(m.group(1));
                if (best == null || code > best.code) best = new Updates(code, tag, name, size,
                    digest.isEmpty()?null:digest.substring(7).toLowerCase(Locale.ROOT),checksum);
            }
        }
        return best;
    }

    static Updates check() throws IOException, JSONException {
        // The OS may still be connecting when the app starts. Retry transport failures once.
        try { return request(); }
        catch (IOException first) {
            if (String.valueOf(first.getMessage()).startsWith("HTTP ")) throw first;
            try { Thread.sleep(1500); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); throw first; }
            return request();
        }
    }

    private static Updates request() throws IOException, JSONException {
        HttpsURLConnection c = (HttpsURLConnection)new URL(API).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(7000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent", "RPmodsBeat-Mobile");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (Reader reader = new InputStreamReader(c.getInputStream(), "UTF-8")) {
                StringBuilder body = new StringBuilder();
                char[] buffer = new char[4096];
                for (int n; (n = reader.read(buffer)) != -1;) {
                    if (body.length() + n > 1048576) throw new IOException("Response too long");
                    body.append(buffer, 0, n);
                }
                return latest(new JSONArray(body.toString()));
            }
        } finally { c.disconnect(); }
    }

    // GitHub asset URLs are derived from validated tags and names, not arbitrary API URLs.
    static boolean trusted(URL url) {
        if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getRef()!=null
            ||(url.getPort()!=-1&&url.getPort()!=443))return false;
        String host=url.getHost().toLowerCase(Locale.ROOT);
        if(host.equals("github.com"))return url.getQuery()==null&&url.getPath().matches("/RPmods/RPmodsBeat/releases/download/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}/RPmodsBeat-Android-[1-9][0-9]{0,8}\\.apk(?:\\.sha256)?");
        return host.equals("release-assets.githubusercontent.com")||host.equals("objects.githubusercontent.com")
            ||host.equals("github-releases.githubusercontent.com");
    }
    private static HttpsURLConnection asset(String address,AtomicBoolean cancelled)throws IOException{
        URL url=new URL(address);
        for(int hop=0;hop<6;hop++){
            if(cancelled.get())throw new InterruptedIOException("Descarga cancelada.");
            if(!trusted(url))throw new InvalidDownload("Destino de descarga no autorizado.");
            HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
            c.setConnectTimeout(10000);c.setReadTimeout(15000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","RPmodsBeat-Mobile");
            c.setRequestProperty("Accept-Encoding","identity");
            try{
                int status=c.getResponseCode();
                if(status==200)return c;
                if(status==301||status==302||status==303||status==307||status==308){
                    String location=c.getHeaderField("Location");
                    if(location==null)throw new IOException("Redirección vacía.");
                    url=new URL(url,location);c.disconnect();continue;
                }
                throw new IOException("HTTP "+status);
            }catch(IOException|RuntimeException e){c.disconnect();throw e;}
        }
        throw new IOException("Demasiadas redirecciones.");
    }
    static String checksumDigest(String text,String name)throws IOException{
        String[] fields=text.trim().split("\\s+");
        if(fields.length!=2||!SHA256.matcher(fields[0]).matches()
            ||!(fields[1].equals(name)||fields[1].equals("*"+name)))throw new InvalidDownload("Checksum inválido.");
        return fields[0].toLowerCase(Locale.ROOT);
    }
    private String expectedDigest(AtomicBoolean cancelled)throws IOException{
        if(digest!=null)return digest;
        if(checksum==null)throw new InvalidDownload("Falta el SHA-256 de la actualización.");
        HttpsURLConnection c=asset(checksum,cancelled);
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[1024];
            for(int n;(n=in.read(b))!=-1;){
                if(cancelled.get())throw new InterruptedIOException("Descarga cancelada.");
                if(out.size()+n>4096)throw new InvalidDownload("Checksum demasiado grande.");
                out.write(b,0,n);
            }
            return checksumDigest(out.toString("UTF-8"),name);
        }finally{c.disconnect();}
    }
    static String hex(byte[] bytes){
        StringBuilder s=new StringBuilder(bytes.length*2);
        for(byte b:bytes)s.append(Character.forDigit((b&255)>>4,16)).append(Character.forDigit(b&15,16));
        return s.toString();
    }
    static void verifyCopy(InputStream in,OutputStream out,long size,String expected,AtomicBoolean cancelled,Progress progress)throws IOException{
        if(size<=0||size>MAX_APK)throw new InvalidDownload("Tamaño inválido.");
        final MessageDigest md;
        try{md=MessageDigest.getInstance("SHA-256");}catch(NoSuchAlgorithmException e){throw new IOException(e);}
        byte[] b=new byte[65536];long total=0;int last=-1;
        for(int n;(n=in.read(b))!=-1;){
            if(cancelled.get())throw new InterruptedIOException("Descarga cancelada.");
            if(n==0)continue;
            total+=n;
            if(total>size)throw new InvalidDownload("La descarga supera el tamaño anunciado.");
            out.write(b,0,n);md.update(b,0,n);
            int percent=(int)(total*100/size);
            if(percent!=last){progress.update(total,size);last=percent;}
        }
        if(cancelled.get())throw new InterruptedIOException("Descarga cancelada.");
        if(total!=size)throw new InvalidDownload("La descarga está incompleta.");
        if(expected==null||!expected.equalsIgnoreCase(hex(md.digest())))throw new InvalidDownload("No coincide el SHA-256 de la descarga.");
    }

    // Returns a private temporary file. The caller verifies Android package identity and signer
    // before moving it to the provider's installable file name.
    File download(File dir,AtomicBoolean cancelled,Progress progress)throws IOException{
        if(!dir.isDirectory()&&!dir.mkdirs())throw new InvalidDownload("No se pudo preparar el almacenamiento.");
        if(dir.getUsableSpace()<size+8L*1024*1024)throw new InvalidDownload("No hay suficiente espacio libre.");
        String expected=expectedDigest(cancelled);
        File temp=File.createTempFile("downloading-", ".apk",dir);
        boolean ok=false;
        try{
            HttpsURLConnection c=asset(download,cancelled);
            try{
                long length=c.getContentLengthLong();
                if(length>=0&&length!=size)throw new InvalidDownload("Tamaño de descarga inesperado.");
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(temp)){
                    verifyCopy(in,out,size,expected,cancelled,progress);out.getFD().sync();
                }
            }finally{c.disconnect();}
            ok=true;return temp;
        }finally{if(!ok)temp.delete();}
    }
}
