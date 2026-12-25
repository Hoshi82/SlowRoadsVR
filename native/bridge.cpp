#include <windows.h>
#include <d3d11.h>
#include <wrl/client.h>
#include <cstdio>
#include <io.h>
#include <fcntl.h>
#include <vector>
#ifdef SR_OPENXR
struct HmdMatrix34_t {float m[3][4];};
struct HmdMatrix44_t {float m[4][4];};
#else
#include "openvr.h"
using namespace vr;
#endif
using Microsoft::WRL::ComPtr;
#define CHECK(test) if(!(test)){fprintf(stderr,"Failed: %s (VR %d)\n",#test,int(error));return 1;}
#include "gpu.h"
#include "menu.h"
#include "panel.h"
#include "size.h"
#ifdef SR_OPENXR
#include "xr-output.h"
#endif
int wmain(int argc,wchar_t**argv){
#ifdef SR_OPENXR
 constexpr int error=0;
#else
 EVRInitError error=VRInitError_None;
#endif
 CHECK(argc==3);
 int n=_wtoi(argv[2]);
 CHECK(n==0 || (n>=384 && n<=4096));
#ifdef SR_OPENXR
 constexpr bool test=false,gpuTest=false;
 UINT w=n,h=n;
 ComPtr<ID3D11Device> dev;
 ComPtr<ID3D11DeviceContext> ctx;
 XrOutput xr;
 CHECK(xr.setup(dev,ctx,w,h));
 const bool probe=!wcscmp(argv[1],L"--probe");
 unsigned probeCount=0;
#else
 auto dll=LoadLibraryExW(argv[1],nullptr,LOAD_WITH_ALTERED_SEARCH_PATH);
 CHECK(dll);
 auto init=(decltype(&VR_InitInternal2))GetProcAddress(dll,"VR_InitInternal2");
 auto get=(decltype(&VR_GetGenericInterface))GetProcAddress(dll,"VR_GetGenericInterface");
 auto stop=(decltype(&VR_ShutdownInternal))GetProcAddress(dll,"VR_ShutdownInternal");
 CHECK(init && get && stop);
 const bool gpuTest=!wcscmp(argv[2],L"gpu-test");
 const bool test=gpuTest||!wcscmp(argv[2],L"beyond-test") || !wcscmp(argv[2],L"quest-test");
 if(!test)init(&error,VRApplication_Scene,nullptr);
 CHECK(!error);
 struct Guard {decltype(stop) fn; ~Guard(){if(fn)fn();}} guard{test?nullptr:stop};
 IVRSystem* sys=nullptr;
 IVRCompositor* comp=nullptr;
 int adapter=-1;
 if(!test){
  sys=(IVRSystem*)get(IVRSystem_Version,&error);
  CHECK(sys);
  comp=(IVRCompositor*)get(IVRCompositor_Version,&error);
  CHECK(comp);
  comp->SetTrackingSpace(TrackingUniverseSeated);
  fprintf(stderr,"Headset refresh %.2f Hz\n",sys->GetFloatTrackedDeviceProperty(0,Prop_DisplayFrequency_Float));
  sys->GetDXGIOutputInfo(&adapter);
 }
 UINT w=n,h=n;
 if(!n)nativeSize(sys,argv[2],w,h);
 CHECK(w>=384 && h>=384 && w<=4096 && h<=4096);
 ComPtr<IDXGIFactory1> factory;
 ComPtr<IDXGIAdapter1> gpu;
 CHECK(SUCCEEDED(CreateDXGIFactory1(IID_PPV_ARGS(&factory))));
 if(!test){CHECK(SUCCEEDED(factory->EnumAdapters1(adapter<0?0:adapter,&gpu)));}
 ComPtr<ID3D11Device> dev;
 ComPtr<ID3D11DeviceContext> ctx;
 CHECK(SUCCEEDED(D3D11CreateDevice(gpu.Get(),gpuTest?D3D_DRIVER_TYPE_HARDWARE:test?D3D_DRIVER_TYPE_WARP:D3D_DRIVER_TYPE_UNKNOWN,nullptr,0,nullptr,0,D3D11_SDK_VERSION,&dev,nullptr,&ctx)));
#endif
 D3D11_TEXTURE2D_DESC desc={w,h,1,1,DXGI_FORMAT_R8G8B8A8_UNORM,{1,0},D3D11_USAGE_DEFAULT,D3D11_BIND_SHADER_RESOURCE|D3D11_BIND_RENDER_TARGET,0,0};
 ComPtr<ID3D11Texture2D> tex[2];
 for(auto& t:tex){CHECK(SUCCEEDED(dev->CreateTexture2D(&desc,nullptr,&t)));}
 _setmode(_fileno(stdout),_O_BINARY);
 _setmode(_fileno(stdin),_O_BINARY);
 std::vector<unsigned char> data(w*h*8);
 struct Packet{HmdMatrix34_t head,eyes[2];HmdMatrix44_t proj[2];float controllers[2][20],extra[4];} packet{};
 static_assert(sizeof(Packet)==448);
#ifndef SR_OPENXR
 VRTextureBounds_t bounds{0,1,1,0};
#endif
 fprintf(stderr,"Ready %ux%u px\n",w,h);
 UINT dims[]={w,h};
#ifdef SR_OPENXR
 if(!probe)
#endif
 if(!fwrite(dims,sizeof dims,1,stdout)||fflush(stdout))return 1;
 GpuPair shared;
#ifndef SR_OPENXR
 VRTextureBounds_t upright{0,0,1,1};
#endif
 MenuScreen screen;
 PanelSpace panel;
 bool initial=true,dash=false;
 if(test){
  for(int j=0;j<3;j++)packet.head.m[j][j]=1;
  // A fixed screen moves out of view when turning; centering restores it.
  PanelSpace reference;
  HmdMatrix34_t head=packet.head,eye=head;
  eye.m[0][3]=.032f;
  reference.center(head);
  head.m[0][0]=head.m[2][2]=0;
  head.m[0][2]=1;head.m[2][0]=-1;head.m[0][3]=.2f;
  auto moved=reference.relativeEye(head,eye);
  CHECK(moved.m[0][2]==1 && moved.m[0][3]==.2f);
  reference.center(head);
  auto centered=reference.relativeEye(head,eye);
  CHECK(std::abs(centered.m[0][2])<.00001f && std::abs(centered.m[0][3]-.032f)<.00001f);
  head.m[0][2]=.8f;head.m[1][2]=-.6f;
  reference.center(head);
  CHECK(reference.relativeEye(head,eye).m[1][2]==-.6f);
 }
 unsigned frames=0;ULONGLONG start=GetTickCount64();
 bool wasGPU=false;
 std::vector<unsigned char> ui;
 bool wasMenu=false;
 while(true){
#ifdef SR_OPENXR
  if(!xr.next(packet))return 2;
  if(probe){
   if(!probeCount)fprintf(stderr,"OpenXR eye spacing %.1f mm, FOV factors %.2f %.2f\n",1000.f*(packet.eyes[1].m[0][3]-packet.eyes[0].m[0][3]),packet.proj[0].m[0][0],packet.proj[0].m[1][1]);
   for(int i=0;i<2;i++){
    ComPtr<ID3D11RenderTargetView> target;
    CHECK(SUCCEEDED(dev->CreateRenderTargetView(tex[i].Get(),nullptr,&target)));
    float black[4]={0,0,0,1};ctx->ClearRenderTargetView(target.Get(),black);
    CHECK(xr.submit(i,dev.Get(),ctx.Get(),tex[i].Get(),true));
   }
   CHECK(xr.end(true));
   if(++probeCount==6){fprintf(stderr,"OpenXR probe OK\n");return 0;}
   continue;
  }
#else
  if(!test){
  VREvent_t event{};
  while(sys->PollNextEvent(&event,sizeof event)){
   if(event.eventType==VREvent_Quit){sys->AcknowledgeQuit_Exiting();return 0;}
  }
  TrackedDevicePose_t pose{};
  auto result=comp->WaitGetPoses(&pose,1,nullptr,0);
  if(result==VRCompositorError_DoNotHaveFocus || !pose.bPoseIsValid){
   DWORD available=0;
   if(GetFileType(GetStdHandle(STD_INPUT_HANDLE))==FILE_TYPE_PIPE &&
      !PeekNamedPipe(GetStdHandle(STD_INPUT_HANDLE),nullptr,0,nullptr,&available,nullptr))return 0;
   Sleep(20);continue;
  }
  CHECK(result==VRCompositorError_None);
  packet.head=pose.mDeviceToAbsoluteTracking;
  for(int i=0;i<2;++i){
   packet.eyes[i]=sys->GetEyeToHeadTransform(EVREye(i));
   packet.proj[i]=sys->GetProjectionMatrix(EVREye(i),0.05f,10000.f);
  }
  }
#endif
  UINT wh[2];
  if(!fwrite(&packet,sizeof packet,1,stdout)||fflush(stdout)||!fread(wh,sizeof wh,1,stdin))break;
  if(initial){panel.center(packet.head);initial=false;}
  while(wh[0]==0xfffffffe){
   UINT command=wh[1];
   if(command==1){panel.center(packet.head);fprintf(stderr,"Center\n");}
   else if(command==2){dash=false;fprintf(stderr,"Dashboard off\n");}
   else if(command==3){
    if(!fread(wh,sizeof wh,1,stdin))return 0;
    CHECK(wh[0]>0 && wh[0]<=4096 && wh[1]>0 && wh[1]<=4096);
    ui.resize(wh[0]*wh[1]*4);
    if(!fread(ui.data(),ui.size(),1,stdin))return 0;
    if(!screen.vs){CHECK(screen.init(dev.Get(),tex));}
    CHECK(screen.upload(dev.Get(),ctx.Get(),wh[0],wh[1],ui.data()));
    if(!dash)fprintf(stderr,"Dashboard on\n");
    dash=true;
   }else return 1;
   if(!fread(wh,sizeof wh,1,stdin))return 0;
  }
  bool gpuFrame=wh[0]==0xffffffff;
  if(gpuFrame){
   HANDLE remote=nullptr;
   if(!fread(&remote,sizeof remote,1,stdin))break;
   if(!shared.copy(dev.Get(),ctx.Get(),w,h,wh[1],remote)){
    fprintf(stderr,"GPU copy failed %lu\n",GetLastError());
    fwrite("FAIL",4,1,stdout);fflush(stdout);
    if(!fread(wh,sizeof wh,1,stdin))break;
    gpuFrame=false;
   }
  }
  const bool menu=!gpuFrame && wh[0]!=0;
  if(wasGPU!=gpuFrame){fprintf(stderr,"GPU %s\n",gpuFrame?"active":"inactive");wasGPU=gpuFrame;}
  if(menu!=wasMenu){fprintf(stderr,"%s\n",menu?"Menu":"Stereo");wasMenu=menu;}
  if(menu){
   dash=false;
   CHECK(wh[0]<=4096 && wh[1]>0 && wh[1]<=4096);
   ui.resize(wh[0]*wh[1]*4);
   if(!fread(ui.data(),ui.size(),1,stdin))break;
   if(!screen.vs){CHECK(screen.init(dev.Get(),tex));}
   CHECK(screen.upload(dev.Get(),ctx.Get(),wh[0],wh[1],ui.data()));
  }else if(!gpuFrame&&!fread(data.data(),data.size(),1,stdin))break;
  for(int i=0;i<2;++i){
   if(!menu&&!gpuFrame)ctx->UpdateSubresource(tex[i].Get(),0,nullptr,data.data()+i*w*h*4,w*4,0);
   if(menu||dash){
    if(test){
     for(int k=0;k<3;k++)packet.eyes[i].m[k][k]=packet.proj[i].m[k][k]=1;
     packet.eyes[i].m[0][3]=i?.032f:-.032f;
    }
    if(gpuFrame&&!screen.gpuTarget[i]){
     CHECK(SUCCEEDED(dev->CreateRenderTargetView(shared.eyes[i].Get(),nullptr,&screen.gpuTarget[i])));
    }
    const auto eye=panel.relativeEye(packet.head,packet.eyes[i]);
    screen.draw(ctx.Get(),w,h,i,eye,packet.proj[i],dash,gpuFrame);
   }
   ID3D11Texture2D* output=gpuFrame?shared.eyes[i].Get():tex[i].Get();
   if(gpuTest){
    if(frames==5){
     D3D11_TEXTURE2D_DESC rd{};output->GetDesc(&rd);
     rd.Usage=D3D11_USAGE_STAGING;rd.BindFlags=0;rd.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
     ComPtr<ID3D11Texture2D> staging;
     CHECK(SUCCEEDED(dev->CreateTexture2D(&rd,nullptr,&staging)));
     ctx->CopyResource(staging.Get(),output);
     D3D11_MAPPED_SUBRESOURCE map{};
     CHECK(SUCCEEDED(ctx->Map(staging.Get(),0,D3D11_MAP_READ,0,&map)));
     auto px=(unsigned char*)map.pData+map.RowPitch*(h/2)+4*(w/2);
     if(dash){
      auto band=(unsigned char*)map.pData+map.RowPitch*(h*58/100)+4*(w/2);
      fprintf(stderr,"Dashboard pixel %u %u %u\n",band[0],band[1],band[2]);
      CHECK(band[0]==255&&band[1]==0&&band[2]==255);
     }
     fprintf(stderr,"Eye %d sample %u %u %u\n",i,px[0],px[1],px[2]);
     ctx->Unmap(staging.Get(),0);
    }
    continue;
   }
   if(test){
    auto rd=desc;
    rd.Usage=D3D11_USAGE_STAGING;rd.BindFlags=0;rd.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    ComPtr<ID3D11Texture2D> staging;
    CHECK(SUCCEEDED(dev->CreateTexture2D(&rd,nullptr,&staging)));
    ctx->CopyResource(staging.Get(),tex[i].Get());
    D3D11_MAPPED_SUBRESOURCE map{};
    CHECK(SUCCEEDED(ctx->Map(staging.Get(),0,D3D11_MAP_READ,0,&map)));
    if(menu||dash){
     auto pixel=[&](int x,int y){return (unsigned char*)map.pData+y*map.RowPitch+x*4;};
     if(dash){
      CHECK(pixel(w/2,h/2)[0]==255 && pixel(w/2,h*35/100)[2]==255);
      CHECK(pixel(0,0)[0]==i+1);
     }else{
     CHECK(pixel(w/2,h*3/5)[0]==255 && pixel(w/2,h*2/5)[2]==255);
     CHECK(pixel(0,0)[0]==0 && pixel(w/2,h*3/5)[2]==0);
     }
    }else for(UINT y=0;y<h;y++)for(UINT x=0;x<w*4;x++){
     CHECK(((unsigned char*)map.pData)[map.RowPitch*y+x]==i+1);
    }
    ctx->Unmap(staging.Get(),0);
    continue;
   }
#ifdef SR_OPENXR
   CHECK(xr.submit(i,dev.Get(),ctx.Get(),output,!gpuFrame));
#else
   Texture_t t{output,TextureType_DirectX,ColorSpace_Gamma};
   auto err=comp->Submit(EVREye(i),&t,gpuFrame?&upright:&bounds);
   if(err && err!=VRCompositorError_DoNotHaveFocus){fprintf(stderr,"Submit: %d\n",int(err));return 2;}
#endif
  }
#ifdef SR_OPENXR
  CHECK(xr.end(true));
#else
  ctx->Flush();
  if(!test)comp->PostPresentHandoff();
#endif
  if(menu){frames=0;start=GetTickCount64();}
  else if(++frames && GetTickCount64()-start>=5000){
   fprintf(stderr,"Stereo %s %.1f FPS\n",gpuFrame?"GPU":"CPU",frames*1000.0/(GetTickCount64()-start));
   start=GetTickCount64();frames=0;
  }
 }
}



