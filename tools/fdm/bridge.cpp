#include <FGFDMExec.h>
#include <emscripten/bind.h>
#include <emscripten/heap.h>
#include <array>
#include <cmath>
#include <memory>
#include <malloc.h>
#include <stdexcept>

namespace {
using JSBSim::FGFDMExec;
using emscripten::val;

constexpr const char* outputs[] = {
  "simulation/sim-time-sec", "position/lat-geod-deg", "position/long-gc-deg",
  "position/h-sl-ft", "attitude/phi-rad", "attitude/theta-rad", "attitude/psi-rad",
  "velocities/u-fps", "velocities/v-fps", "velocities/w-fps",
  "velocities/p-rad_sec", "velocities/q-rad_sec", "velocities/r-rad_sec",
  "velocities/vt-fps", "velocities/h-dot-fps", "aero/alpha-rad", "aero/beta-rad",
  "propulsion/engine/set-running", "propulsion/engine/engine-rpm",
  "propulsion/engine/thrust-lbs"
};
constexpr const char* commands[] = {
  "fcs/aileron-cmd-norm", "fcs/elevator-cmd-norm", "fcs/rudder-cmd-norm",
  "fcs/throttle-cmd-norm"
};

class Trainer {
  std::unique_ptr<FGFDMExec> exec;
  std::array<SGPropertyNode*, std::size(outputs)> state{};
  std::array<SGPropertyNode*, std::size(commands)> controls{};

  SGPropertyNode* property(const char* path) {
    auto node = exec->GetPropertyManager()->GetNode(path, false);
    if (!node) throw std::runtime_error(std::string("Eksik özellik: ") + path);
    return node;
  }

public:
  // Sıfırlamada yakıt, integratör geçmişi ve kontrol sistemi birlikte yenilenir.
  std::string initialize() {
    try {
      exec.reset();
      exec = std::make_unique<FGFDMExec>();
      exec->SetDebugLevel(0);
      exec->SetRootDir(SGPath("/"));
      if (!exec->LoadModel(SGPath("aircraft"), SGPath("engine"), SGPath("systems"), "mera"))
        throw std::runtime_error("Mera XML kaynakları yüklenemedi");
      exec->Setdt(1.0 / 60.0);
      for (size_t i = 0; i < controls.size(); ++i) controls[i] = property(commands[i]);
      for (size_t i = 0; i < state.size(); ++i) state[i] = property(outputs[i]);
      property("fcs/mera-elevator-rad");
      property("ic/lat-geod-deg")->setDoubleValue(39);
      property("ic/long-gc-deg")->setDoubleValue(32);
      property("ic/h-sl-ft")->setDoubleValue(3000);
      property("ic/vt-fps")->setDoubleValue(165);
      property("ic/alpha-rad")->setDoubleValue(0.034);
      property("ic/gamma-rad")->setDoubleValue(0);
      if (!exec->RunIC()) throw std::runtime_error("RunIC başarısız");
      property("propulsion/set-running")->setIntValue(-1);
      if (!property("propulsion/engine/set-running")->getBoolValue())
        throw std::runtime_error("Motor başlatılamadı");
      input(0, 0, 0, 0.65);
      return {};
    } catch (const std::exception& error) {
      exec.reset();
      return error.what();
    } catch (const std::string& error) {
      exec.reset();
      return error;
    } catch (...) {
      exec.reset();
      return "JSBSim başlatılamadı";
    }
  }

  bool input(double roll, double pitch, double yaw, double throttle) {
    const double values[] = {roll, pitch, yaw, throttle};
    if (!exec || throttle < 0) return false;
    for (double v : values) if (!std::isfinite(v) || std::abs(v) > 1) return false;
    for (size_t i = 0; i < controls.size(); ++i) controls[i]->setDoubleValue(values[i]);
    return true;
  }

  bool step() {
    return exec && exec->Run();
  }

  val read() const {
    if (!exec) return val::null();
    auto sample = val::object();
    for (size_t i = 0; i < state.size(); ++i)
      sample.set(outputs[i], state[i]->getDoubleValue());
    return sample;
  }
};
}

EMSCRIPTEN_BINDINGS(fdm) {
  emscripten::class_<Trainer>("Trainer")
    .constructor<>()
    .function("initialize", &Trainer::initialize)
    .function("input", &Trainer::input)
    .function("step", &Trainer::step)
    .function("read", &Trainer::read);
  emscripten::function("heapBytes", &emscripten_get_heap_size);
  emscripten::function("allocatedBytes", +[]() { return mallinfo().uordblks; });
}
